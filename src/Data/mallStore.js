import { supabase, isSupabaseConfigured } from '../supabaseClient';
import { INITIAL_SHOPS, INITIAL_PRODUCTS, INITIAL_ORDERS, INITIAL_REVIEWS } from './initialMallData';

const STORAGE_KEYS = {
  SHOPS: 'sc_shops_v12',
  PRODUCTS: 'sc_products_v28',
  ORDERS: 'sc_orders_v10',
  REVIEWS: 'sc_reviews_v10',
  APPLICATIONS: 'sc_store_applications_v1'
};

// Safe LocalStorage helpers
const getStoredList = (key, fallback = []) => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : fallback;
  } catch (e) {
    console.warn(`Error reading ${key} from storage:`, e);
    return fallback;
  }
};

const setStoredList = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn(`Error writing ${key} to storage:`, e);
  }
};

// Build a short uppercase prefix from a shop name, e.g.
// "Kinetics Apparel Co." -> "KAC", "Sando" -> "SAN".
const buildTrackingPrefix = (shopName) => {
  const cleaned = String(shopName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);

  let prefix = words.map((word) => word[0]).join('').toUpperCase();
  if (prefix.length < 3) {
    prefix = `${prefix}${words.join('').replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`.slice(0, 3);
  }

  return (prefix || 'SC').slice(0, 3);
};

// Generate a customer-facing tracking ID like "KAC-4821". Keeping it
// alphanumeric makes it impossible to confuse with the 4-digit delivery PIN.
export const generateTrackingId = (existingOrders = [], shopName = '') => {
  const prefix = buildTrackingPrefix(shopName);
  const used = new Set(
    existingOrders
      .map((order) => String(order?.tracking_id || '').trim().toUpperCase())
      .filter(Boolean)
  );

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!used.has(candidate)) return candidate;
  }

  // Deterministic fallback if the random generator keeps colliding.
  for (let code = 1000; code <= 9999; code += 1) {
    const candidate = `${prefix}-${code}`;
    if (!used.has(candidate)) return candidate;
  }

  return `${prefix}-${String(Date.now()).slice(-4)}`;
};

// Public helper so every screen shows the same tracking ID for an order.
// Legacy orders created before tracking IDs existed fall back to a stable
// alphanumeric code derived from the internal id.
export const getTrackingId = (order) => {
  if (!order) return '----';
  if (order.tracking_id) return String(order.tracking_id);

  const numericId = Number(order.id);
  if (Number.isFinite(numericId) && numericId > 0) {
    return `SC-${String(numericId).padStart(4, '0')}`;
  }

  return order.id ? `SC-${String(order.id).toUpperCase()}` : '----';
};

// Give older locally stored orders a permanent alphanumeric tracking ID.
const backfillLocalTrackingIds = () => {
  const storedOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  if (!storedOrders.some((order) => !order.tracking_id)) return;

  const shops = getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
  const used = [];
  const updated = storedOrders.map((order) => {
    const isLegacyNumeric = /^\d{4}$/.test(String(order.tracking_id || ''));
    if (order.tracking_id && !isLegacyNumeric) {
      used.push(order);
      return order;
    }
    const shop = shops.find((s) => String(s.id) === String(order.retailer_id));
    const trackingId = generateTrackingId(used, shop?.shop_name);
    const upgraded = { ...order, tracking_id: trackingId };
    used.push(upgraded);
    return upgraded;
  });

  setStoredList(STORAGE_KEYS.ORDERS, updated);
};

// Initialize default storage on first load
export const initializeLocalStorage = () => {
  // Clean up legacy storage versions
  try {
    localStorage.removeItem('sc_shops_v1');
    localStorage.removeItem('sc_products_v1');
    localStorage.removeItem('sc_shops_v2');
    localStorage.removeItem('sc_products_v2');
    localStorage.removeItem('sc_shops_v3');
    localStorage.removeItem('sc_products_v3');
    localStorage.removeItem('sc_shops_v4');
    localStorage.removeItem('sc_products_v4');
    localStorage.removeItem('sc_shops_v5');
    localStorage.removeItem('sc_products_v5');
    localStorage.removeItem('sc_orders_v5');
    localStorage.removeItem('sc_shops_v6');
    localStorage.removeItem('sc_products_v6');
    localStorage.removeItem('sc_orders_v6');
    localStorage.removeItem('sc_shops_v7');
    localStorage.removeItem('sc_products_v7');
    localStorage.removeItem('sc_orders_v7');
    localStorage.removeItem('sc_shops_v8');
    localStorage.removeItem('sc_products_v8');
    localStorage.removeItem('sc_orders_v8');
    localStorage.removeItem('sc_reviews_v8');
    localStorage.removeItem('sc_shops_v9');
    localStorage.removeItem('sc_products_v9');
    localStorage.removeItem('sc_orders_v9');
    localStorage.removeItem('sc_reviews_v9');
    localStorage.removeItem('sc_products_v10');
    localStorage.removeItem('sc_products_v11');
    localStorage.removeItem('sc_products_v12');
    localStorage.removeItem('sc_products_v13');
    localStorage.removeItem('sc_products_v14');
    localStorage.removeItem('sc_products_v15');
    localStorage.removeItem('sc_products_v16');
    localStorage.removeItem('sc_products_v17');
    localStorage.removeItem('sc_products_v18');
    localStorage.removeItem('sc_products_v19');
    localStorage.removeItem('sc_products_v20');
    localStorage.removeItem('sc_products_v21');
    localStorage.removeItem('sc_products_v22');
    localStorage.removeItem('sc_products_v23');
    localStorage.removeItem('sc_products_v24');
    localStorage.removeItem('sc_products_v25');
    localStorage.removeItem('sc_products_v26');
    localStorage.removeItem('sc_products_v27');
    localStorage.removeItem('sc_shops_v10');
    localStorage.removeItem('sc_shops_v11');
  } catch (e) {}

  if (!localStorage.getItem(STORAGE_KEYS.SHOPS)) {
    setStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
    setStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.ORDERS)) {
    setStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.REVIEWS)) {
    setStoredList(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS || []);
  }

  backfillLocalTrackingIds();
};

initializeLocalStorage();

// Helper to prevent slow network / paused DB from blocking screen navigation
const withTimeout = (promise, ms = 1200) => {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Supabase request timed out')), ms))
  ]);
};

// ==========================================
// 1. SHOPS & PROFILES (SYNC & ASYNC)
// ==========================================

export const getShopsSync = () => {
  return getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
};

export const getShopByIdSync = (shopId) => {
  const shops = getShopsSync();
  return shops.find((s) => String(s.id) === String(shopId)) || null;
};

export const getShops = async () => {
  const localShops = getShopsSync();

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await withTimeout(
        supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false })
      );

      if (!error && Array.isArray(data)) {
        // The admin profile is not a storefront; keep it out of the mall directory.
        const remoteShops = data.filter((profile) => profile.role !== 'admin');
        const remoteIds = new Set(remoteShops.map((shop) => String(shop.id)));
        // Always keep the seeded demo storefronts so the mall is never empty,
        // while showing every real store provisioned through Supabase.
        const demoShops = localShops.filter((shop) => !remoteIds.has(String(shop.id)));
        return [...remoteShops, ...demoShops];
      }
    } catch (err) {
      console.warn('Falling back to local shops:', err);
    }
  }

  return localShops;
};

export const getShopById = async (shopId) => {
  // Fast sync lookup first
  const localShop = getShopByIdSync(shopId);
  if (localShop) {
    return localShop;
  }
  const shops = await getShops();
  return shops.find((s) => String(s.id) === String(shopId)) || null;
};

export const createShop = async (shopData) => {
  const initials = shopData.shop_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const brandSvgLogo =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <linearGradient id="g1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" rx="40" fill="#0f172a"/>
  <rect x="12" y="12" width="176" height="176" rx="32" fill="none" stroke="url(#g1)" stroke-width="4"/>
  <circle cx="100" cy="100" r="65" fill="#1e293b" stroke="#60a5fa" stroke-width="3"/>
  <text x="100" y="124" font-family="'Montserrat', 'Inter', system-ui, sans-serif" font-size="64" font-weight="900" fill="#ffffff" text-anchor="middle">${initials || 'SC'}</text>
</svg>
`.trim());

  const defaultBanner =
    shopData.banner_url ||
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&auto=format&fit=crop&q=80';

  const newShop = {
    id: shopData.id || generateUUID(),
    shop_name: shopData.shop_name.trim(),
    category: shopData.category || 'general',
    department: shopData.department || 'General Store',
    rating: 5.0,
    reviews_count: 0,
    location_in_mall: 'Verified Online Store',
    phone: shopData.phone || '+1 (555) 000-0000',
    email: (shopData.email || '').trim().toLowerCase(),
    role: 'retailer',
    description: shopData.description || 'Welcome to our verified official online storefront.',
    logo_url: shopData.logo_url || brandSvgLogo,
    banner_url: defaultBanner,
    accent_color: shopData.accent_color || '#3b82f6',
    header_gradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #334155 100%)',
    created_at: new Date().toISOString()
  };

  // Local sync
  const currentShops = getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
  const updatedShops = [newShop, ...currentShops];
  setStoredList(STORAGE_KEYS.SHOPS, updatedShops);

  // Supabase sync (the auth trigger may have already created the profile row,
  // so upsert to enrich it rather than failing on a duplicate key).
  if (isSupabaseConfigured && supabase && isValidUUID(newShop.id)) {
    try {
      await withTimeout(
        supabase.from('profiles').upsert(
          [
            {
              id: newShop.id,
              shop_name: newShop.shop_name,
              role: 'retailer',
              category: newShop.category,
              description: newShop.description,
              banner_url: newShop.banner_url,
              email: newShop.email,
              phone: newShop.phone
            }
          ],
          { onConflict: 'id' }
        )
      );
    } catch (e) {
      console.warn('Supabase shop insert fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:shops_updated', { detail: newShop }));
  }

  return newShop;
};

export const updateShop = async (shopId, updates) => {
  const currentShops = getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
  let updatedShop = null;

  let updatedShops = currentShops.map((shop) => {
    if (String(shop.id) === String(shopId)) {
      updatedShop = { ...shop, ...updates };
      return updatedShop;
    }
    return shop;
  });

  // A shop provisioned on another device may only exist in Supabase, so seed
  // the local cache from the incoming changes instead of silently doing nothing.
  if (!updatedShop) {
    updatedShop = { id: shopId, ...updates };
    updatedShops = [updatedShop, ...currentShops];
  }

  setStoredList(STORAGE_KEYS.SHOPS, updatedShops);

  if (isSupabaseConfigured && supabase && isValidUUID(shopId)) {
    try {
      await withTimeout(
        supabase
          .from('profiles')
          .update({
            shop_name: updatedShop.shop_name,
            banner_url: updatedShop.banner_url,
            description: updatedShop.description,
            category: updatedShop.category,
            email: updatedShop.email,
            phone: updatedShop.phone
          })
          .eq('id', shopId)
      );
    } catch (e) {
      console.warn('Supabase shop update fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:shops_updated', { detail: updatedShop }));
  }

  return updatedShop;
};

export const deleteShop = async (shopId) => {
  const currentShops = getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
  const updatedShops = currentShops.filter((s) => String(s.id) !== String(shopId));
  setStoredList(STORAGE_KEYS.SHOPS, updatedShops);

  // Also clean up products belonging to this shop
  const currentProducts = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  const updatedProducts = currentProducts.filter((p) => String(p.retailer_id) !== String(shopId));
  setStoredList(STORAGE_KEYS.PRODUCTS, updatedProducts);

  // Supabase sync if enabled
  if (isSupabaseConfigured && supabase && isValidUUID(shopId)) {
    try {
      await withTimeout(
        supabase.from('products').delete().eq('retailer_id', shopId)
      );
      await withTimeout(
        supabase.from('profiles').delete().eq('id', shopId)
      );
    } catch (e) {
      console.warn('Supabase shop delete fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:shops_updated', { detail: { id: shopId, deleted: true } }));
  }

  return true;
};

export const normalizePhone = (phoneStr) => {
  if (!phoneStr) return '';
  return String(phoneStr).replace(/\D/g, '');
};

// ==========================================
// 2. PRODUCTS & INVENTORY (SYNC & ASYNC)
// ==========================================

export const getProductsSync = (retailerId = null) => {
  const allProducts = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  if (retailerId) {
    return allProducts.filter((p) => String(p.retailer_id) === String(retailerId));
  }
  return allProducts;
};

export const getProducts = async (retailerId = null) => {
  const localProducts = getProductsSync(retailerId);

  // Demo storefronts use non-UUID ids, so there is nothing to query remotely.
  if (isSupabaseConfigured && supabase && (!retailerId || isValidUUID(retailerId))) {
    try {
      let query = supabase.from('products').select('*').order('created_at', { ascending: false });
      if (retailerId) {
        query = query.eq('retailer_id', retailerId);
      }
      const { data, error } = await withTimeout(query);

      if (!error && Array.isArray(data)) {
        const remoteIds = new Set(data.map((product) => String(product.id)));
        const localOnly = localProducts.filter(
          (product) => !remoteIds.has(String(product.id))
        );
        return [...data, ...localOnly];
      }
    } catch (e) {
      console.warn('Falling back to local products:', e);
    }
  }

  return localProducts;
};

export const saveProduct = async (productData) => {
  const timestamp = Date.now();
  const isEditing = Boolean(productData.id);
  const productId = productData.id || `prod-${timestamp}`;

  const formattedProduct = {
    id: productId,
    retailer_id: productData.retailer_id,
    name: productData.name.trim(),
    category: productData.category || 'streetwear',
    item_category: productData.item_category || 'tops',
    price: parseFloat(productData.price) || 0,
    badge: productData.badge || '✨ New Item',
    description: productData.description || '',
    image_url: productData.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=900&auto=format&fit=crop&q=80',
    in_stock: productData.in_stock !== undefined ? productData.in_stock : true,
    created_at: productData.created_at || new Date().toISOString()
  };

  // Local storage update
  const currentProds = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  let updatedProds;
  if (isEditing) {
    updatedProds = currentProds.map((p) => String(p.id) === String(productId) ? formattedProduct : p);
  } else {
    updatedProds = [formattedProduct, ...currentProds];
  }
  setStoredList(STORAGE_KEYS.PRODUCTS, updatedProds);

  // Supabase sync (demo stores are local-only; their retailer ids are not UUIDs)
  if (isSupabaseConfigured && supabase && isValidUUID(formattedProduct.retailer_id)) {
    try {
      const remoteIdIsNumeric = /^\d+$/.test(String(productId));

      if (isEditing && remoteIdIsNumeric) {
        await withTimeout(
          supabase.from('products').update(formattedProduct).eq('id', productId)
        );
      } else {
        // products.id is a BIGINT identity column, so let Postgres assign it.
        const { id, ...payload } = formattedProduct;
        const { data, error } = await withTimeout(
          supabase.from('products').insert([payload]).select().maybeSingle()
        );

        if (!error && data?.id) {
          formattedProduct.id = data.id;
          const refreshed = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS).map((p) =>
            String(p.id) === String(productId) ? { ...p, id: data.id } : p
          );
          setStoredList(STORAGE_KEYS.PRODUCTS, refreshed);
        } else if (error) {
          console.warn('Supabase product insert fallback:', error.message);
        }
      }
    } catch (e) {
      console.warn('Supabase product save fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:products_updated', { detail: formattedProduct }));
  }

  return formattedProduct;
};

export const updateProduct = async (productId, updates) => {
  const currentProds = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  const existing = currentProds.find((p) => String(p.id) === String(productId));
  if (!existing) return null;
  const merged = { ...existing, ...updates, id: productId };
  return saveProduct(merged);
};

export const toggleProductStock = async (productId, inStock) => {
  const currentProds = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  const updatedProds = currentProds.map((p) => {
    if (String(p.id) === String(productId)) {
      return { ...p, in_stock: inStock };
    }
    return p;
  });
  setStoredList(STORAGE_KEYS.PRODUCTS, updatedProds);

  if (isSupabaseConfigured && supabase && /^\d+$/.test(String(productId))) {
    try {
      await withTimeout(supabase.from('products').update({ in_stock: inStock }).eq('id', productId));
    } catch (e) {}
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:products_updated', { detail: { productId, inStock } }));
  }
};

export const deleteProduct = async (productId) => {
  const currentProds = getStoredList(STORAGE_KEYS.PRODUCTS, INITIAL_PRODUCTS);
  const updatedProds = currentProds.filter((p) => String(p.id) !== String(productId));
  setStoredList(STORAGE_KEYS.PRODUCTS, updatedProds);

  if (isSupabaseConfigured && supabase && /^\d+$/.test(String(productId))) {
    try {
      await withTimeout(supabase.from('products').delete().eq('id', productId));
    } catch (e) {}
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:products_updated', { detail: { deletedId: productId } }));
  }
};

// ==========================================
// 3. ORDERS & LIVE PIPELINE
// ==========================================

export const getOrders = async (retailerId = null) => {
  const allLocalOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const localOrders = retailerId
    ? allLocalOrders.filter((o) => String(o.retailer_id) === String(retailerId))
    : allLocalOrders;

  // Demo storefronts use non-UUID ids, so their orders are local-only.
  if (isSupabaseConfigured && supabase && (!retailerId || isValidUUID(retailerId))) {
    try {
      let query = supabase.from('orders').select('*').order('created_at', { ascending: false });
      if (retailerId) {
        query = query.eq('retailer_id', retailerId);
      }
      const { data, error } = await withTimeout(query);

      if (!error && Array.isArray(data)) {
        // Orders created before tracking IDs existed get a permanent
        // alphanumeric code, persisted best-effort so it stays the same on
        // every device.
        const localShops = getStoredList(STORAGE_KEYS.SHOPS, INITIAL_SHOPS);
        const localShopNames = {};
        localShops.forEach((shop) => {
          localShopNames[String(shop.id)] = shop.shop_name;
        });

        const usedTracking = data
          .map((order) => String(order.tracking_id || ''))
          .filter(Boolean);
        const trackedRemoteOrders = data.map((order) => {
          const hasLegacyNumericCode = /^\d{4}$/.test(String(order.tracking_id || ''));
          if (order.tracking_id && !hasLegacyNumericCode) return order;
          const trackingId = generateTrackingId(
            usedTracking.map((code) => ({ tracking_id: code })),
            localShopNames[String(order.retailer_id)] || ''
          );
          usedTracking.push(trackingId);
          try {
            Promise.resolve(
              supabase.from('orders').update({ tracking_id: trackingId }).eq('id', order.id)
            ).catch(() => {});
          } catch (e) {}
          return { ...order, tracking_id: trackingId };
        });

        const remoteIds = new Set(trackedRemoteOrders.map((order) => String(order.id)));
        const localOnly = localOrders.filter((order) => !remoteIds.has(String(order.id)));
        return [...trackedRemoteOrders, ...localOnly];
      }
    } catch (e) {
      console.warn('Falling back to local orders:', e);
    }
  }

  return localOrders;
};

export const placeOrder = async (orderData) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);

  // Local id is only an internal record key for demo shops; real shops adopt
  // the Postgres identity id. Customers never see this value.
  const usedIds = new Set(currentOrders.map((order) => String(order.id)));
  let orderId = Math.floor(1000 + Math.random() * 9000);
  while (usedIds.has(String(orderId))) {
    orderId = Math.floor(1000 + Math.random() * 9000);
  }

  // Tracking code is derived from the store name + 4 digits, so it can never
  // be mistaken for the 4-digit delivery PIN.
  let shopName = orderData.retailer_name || orderData.shop_name || '';
  if (!shopName) {
    const localShop = getShopByIdSync(orderData.retailer_id);
    shopName = localShop?.shop_name || '';
  }
  if (!shopName) {
    try {
      const remoteShop = await getShopById(orderData.retailer_id);
      shopName = remoteShop?.shop_name || '';
    } catch (e) {}
  }

  const trackingId = generateTrackingId(currentOrders, shopName);
  const generatedOtp = orderData.delivery_otp || Math.floor(1000 + Math.random() * 9000).toString();

  const newOrder = {
    id: orderId,
    tracking_id: trackingId,
    retailer_id: orderData.retailer_id,
    customer_name: orderData.customer_name.trim(),
    customer_phone: orderData.customer_phone.trim(),
    delivery_notes: orderData.delivery_notes?.trim() || 'Doorstep Delivery',
    total_price: parseFloat(orderData.total_price) || 0,
    status: 'Pending',
    delivery_otp: generatedOtp,
    items: orderData.items || [],
    created_at: new Date().toISOString()
  };

  // Local storage save
  const updatedOrders = [newOrder, ...currentOrders];
  setStoredList(STORAGE_KEYS.ORDERS, updatedOrders);

  // Keep last order in localStorage for quick navbar tracking
  try {
    localStorage.setItem('sc_last_order', JSON.stringify(newOrder));
  } catch (e) {}

  // Supabase save only for real (UUID-backed) storefronts. Demo shops stay local.
  if (isSupabaseConfigured && supabase && isValidUUID(newOrder.retailer_id)) {
    try {
      const { id, ...orderPayload } = newOrder;
      let inserted = null;
      let activePayload = { ...orderPayload };

      const insertPayload = (payload) =>
        withTimeout(supabase.from('orders').insert([payload]).select());

      let { data, error } = await insertPayload(activePayload);

      // A 4-digit code can theoretically collide with another live order.
      // Retry with a fresh code before surfacing the insert failure.
      if (error && error.code === '23505') {
        activePayload.tracking_id = generateTrackingId(currentOrders, shopName);
        newOrder.tracking_id = activePayload.tracking_id;
        ({ data, error } = await insertPayload(activePayload));
      }

      // Older deployments may not have the new columns yet. Drop each missing
      // optional column and retry so the order still reaches the retailer.
      for (let attempt = 0; attempt < 2 && error; attempt += 1) {
        const message = error.message || '';
        const missingColumn =
          error.code === '42703' || /column .* does not exist/i.test(message);
        if (!missingColumn) break;

        const dropTracking = /tracking_id/i.test(message) && 'tracking_id' in activePayload;
        const dropOtp = /delivery_otp/i.test(message) && 'delivery_otp' in activePayload;
        if (!dropTracking && !dropOtp) break;

        console.warn('Supabase order insert retrying without optional columns:', message);
        if (dropTracking) delete activePayload.tracking_id;
        if (dropOtp) delete activePayload.delivery_otp;
        ({ data, error } = await insertPayload(activePayload));
      }

      if (!error && data && data[0]) {
        inserted = data[0];
      }

      if (inserted) {
        newOrder.id = inserted.id;
        const syncedOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS).map((order) =>
          String(order.id) === String(orderId)
            ? { ...order, id: inserted.id, tracking_id: order.tracking_id || newOrder.tracking_id }
            : order
        );
        setStoredList(STORAGE_KEYS.ORDERS, syncedOrders);
        try {
          localStorage.setItem('sc_last_order', JSON.stringify(newOrder));
        } catch (e) {}
      }
    } catch (e) {
      console.warn('Supabase place order fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:orders_updated', { detail: newOrder }));
  }

  return newOrder;
};

export const getLastTrackedOrder = () => {
  try {
    const raw = localStorage.getItem('sc_last_order');
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
};

export const findOrderByIdOrPhone = async (searchTerm) => {
  if (!searchTerm) return null;
  const rawTerm = String(searchTerm).trim();
  const term = rawTerm.toLowerCase();

  // Try Supabase first
  if (isSupabaseConfigured && supabase) {
    // The RPC runs with definer rights so anonymous customers can look up
    // their own order even though direct SELECT on orders is RLS-protected.
    if (typeof supabase.rpc === 'function') {
      try {
        const { data: trackedOrder, error: rpcError } = await withTimeout(
          supabase.rpc('track_order', { p_query: rawTerm })
        );
        if (!rpcError && trackedOrder) {
          const parsed =
            typeof trackedOrder === 'string' ? JSON.parse(trackedOrder) : trackedOrder;
          if (parsed) return parsed;
        }
      } catch (e) {
        // Function not deployed yet: fall through to the legacy queries.
      }
    }

    try {
      // Tracking IDs are alphanumeric (e.g. KAC-4821), so look them up
      // case-insensitively before falling back to id or phone lookup.
      const { data: trackedOrders, error: trackedError } = await withTimeout(
        supabase
          .from('orders')
          .select('*')
          .ilike('tracking_id', rawTerm)
          .order('created_at', { ascending: false })
          .limit(1)
      );

      if (!trackedError && trackedOrders && trackedOrders.length > 0) {
        return trackedOrders[0];
      }

      if (/^\d{1,6}$/.test(rawTerm)) {
        const { data: idOrders, error: idError } = await withTimeout(
          supabase.from('orders').select('*').eq('id', parseInt(rawTerm, 10)).limit(1)
        );
        if (!idError && idOrders && idOrders.length > 0) {
          return idOrders[0];
        }
      } else {
        const { data, error } = await withTimeout(
          supabase
            .from('orders')
            .select('*')
            .ilike('customer_phone', `%${term}%`)
            .order('created_at', { ascending: false })
            .limit(1)
        );
        if (!error && data && data.length > 0) {
          return data[0];
        }
      }
    } catch (e) {
      console.warn('Supabase search order error, falling back to local storage:', e);
    }
  }

  // Fallback to local storage
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const digits = term.replace(/\D/g, '');
  const found = currentOrders.find((o) => {
    const trackingMatch = String(getTrackingId(o)).toLowerCase() === term;
    const idMatch = String(o.id) === rawTerm;
    const phoneMatch =
      o.customer_phone &&
      digits.length >= 4 &&
      o.customer_phone.replace(/\D/g, '').includes(digits);
    return trackingMatch || idMatch || phoneMatch;
  });

  return found || null;
};

// Mirror a verified delivery into this browser's cache so open tracker and
// dashboard panels update immediately, even if the order came from Supabase.
const completeStoredOrderLocally = (orderId) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const updatedOrders = currentOrders.map((o) =>
    String(o.id) === String(orderId) ? { ...o, status: 'Completed' } : o
  );
  setStoredList(STORAGE_KEYS.ORDERS, updatedOrders);

  try {
    const lastRaw = localStorage.getItem('sc_last_order');
    if (lastRaw) {
      const lastObj = JSON.parse(lastRaw);
      if (String(lastObj.id) === String(orderId)) {
        localStorage.setItem(
          'sc_last_order',
          JSON.stringify({ ...lastObj, status: 'Completed' })
        );
      }
    }
  } catch (e) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sc:orders_updated', {
        detail: { orderId, newStatus: 'Completed' }
      })
    );
  }
};

export const confirmOrderDeliveryWithPin = async (orderId, pin) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const order = currentOrders.find((o) => String(o.id) === String(orderId));
  const inputOtp = String(pin || '').trim();

  // Secure server-side path for real shops. This also lets a customer complete
  // an order on a device that has never cached that order locally.
  const shouldUseRemote =
    (!order || isValidUUID(order.retailer_id)) &&
    isSupabaseConfigured &&
    supabase &&
    typeof supabase.rpc === 'function';

  if (shouldUseRemote) {
    try {
      const { data, error } = await withTimeout(
        supabase.rpc('confirm_order_delivery', {
          p_order_id: Number(orderId),
          p_pin: inputOtp
        })
      );

      if (!error && data) {
        const result = typeof data === 'string' ? JSON.parse(data) : data;
        if (result?.success && result.order) {
          completeStoredOrderLocally(orderId);
          return { success: true, order: result.order };
        }
        if (result?.success === false) {
          const message = result.message || '';
          // "Order not found" may just mean the row is local-only; try the
          // local PIN check below. A PIN rejection is authoritative.
          if (!(/locate/i.test(message) && order) && /pin/i.test(message)) {
            return { success: false, message };
          }
        }
      }
    } catch (e) {
      // RPC not deployed yet: fall back to local verification.
    }
  }

  if (!order) {
    return { success: false, message: 'Order could not be located in records.' };
  }

  const storedOtp = String(order.delivery_otp || '').trim();

  // If order has a PIN, verify match (or allow fallback if order was placed prior to OTP feature)
  if (storedOtp && storedOtp !== inputOtp) {
    return {
      success: false,
      message: `Invalid Verification PIN. Please verify the 4-digit code shown on your order receipt.`
    };
  }

  completeStoredOrderLocally(orderId);

  const updatedOrder = { ...order, status: 'Completed' };
  try {
    localStorage.setItem('sc_last_order', JSON.stringify(updatedOrder));
  } catch (e) {}

  return { success: true, order: updatedOrder };
};

export const updateOrderStatus = async (orderId, newStatus) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const updatedOrders = currentOrders.map((o) => {
    if (String(o.id) === String(orderId)) {
      return { ...o, status: newStatus };
    }
    return o;
  });
  setStoredList(STORAGE_KEYS.ORDERS, updatedOrders);

  // Also update last order if matches
  try {
    const lastRaw = localStorage.getItem('sc_last_order');
    if (lastRaw) {
      const lastObj = JSON.parse(lastRaw);
      if (String(lastObj.id) === String(orderId)) {
        localStorage.setItem('sc_last_order', JSON.stringify({ ...lastObj, status: newStatus }));
      }
    }
  } catch (e) {}

  if (isSupabaseConfigured && supabase) {
    try {
      await withTimeout(supabase.from('orders').update({ status: newStatus }).eq('id', orderId));
    } catch (e) {}
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:orders_updated', { detail: { orderId, newStatus } }));
  }
};

export const deleteOrdersByDateRange = async (startDate, endDate) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();

  const remainingOrders = [];
  let deletedCount = 0;
  let deletedRevenue = 0;

  currentOrders.forEach((o) => {
    const orderTime = new Date(o.created_at).getTime();
    if (orderTime >= startMs && orderTime <= endMs) {
      deletedCount += 1;
      if (o.status === 'Completed') {
        deletedRevenue += Number(o.total_price) || 0;
      }
    } else {
      remainingOrders.push(o);
    }
  });

  setStoredList(STORAGE_KEYS.ORDERS, remainingOrders);

  if (isSupabaseConfigured && supabase) {
    try {
      await withTimeout(
        supabase
          .from('orders')
          .delete()
          .gte('created_at', new Date(startDate).toISOString())
          .lte('created_at', new Date(endDate).toISOString())
      );
    } catch (e) {
      console.warn('Supabase delete orders by range fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sc:orders_updated', {
        detail: { deletedRange: true, deletedCount, deletedRevenue }
      })
    );
  }

  return { success: true, deletedCount, deletedRevenue };
};

export const deleteRetailerOrdersByDateRange = async (retailerId, startDate, endDate) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();

  const remainingOrders = [];
  let deletedCount = 0;
  let deletedRevenue = 0;

  currentOrders.forEach((o) => {
    const isThisRetailer = String(o.retailer_id) === String(retailerId);
    const orderTime = new Date(o.created_at).getTime();
    if (isThisRetailer && orderTime >= startMs && orderTime <= endMs) {
      deletedCount += 1;
      if (o.status === 'Completed') {
        deletedRevenue += Number(o.total_price) || 0;
      }
    } else {
      remainingOrders.push(o);
    }
  });

  setStoredList(STORAGE_KEYS.ORDERS, remainingOrders);

  // Demo stores keep non-UUID ids, so their orders never exist remotely.
  if (isSupabaseConfigured && supabase && isValidUUID(retailerId)) {
    try {
      await withTimeout(
        supabase
          .from('orders')
          .delete()
          .eq('retailer_id', retailerId)
          .gte('created_at', new Date(startDate).toISOString())
          .lte('created_at', new Date(endDate).toISOString())
      );
    } catch (e) {
      console.warn('Supabase delete retailer orders by range fallback:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sc:orders_updated', {
        detail: { deletedRange: true, retailerId, deletedCount, deletedRevenue }
      })
    );
  }

  return { success: true, deletedCount, deletedRevenue };
};

export const resetRetailerTodayOrders = async (retailerId) => {
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

  return deleteRetailerOrdersByDateRange(retailerId, startOfDay.toISOString(), endOfDay.toISOString());
};

export const deleteOrder = async (orderId) => {
  const currentOrders = getStoredList(STORAGE_KEYS.ORDERS, INITIAL_ORDERS);
  const target = currentOrders.find((o) => String(o.id) === String(orderId));
  const remaining = currentOrders.filter((o) => String(o.id) !== String(orderId));
  setStoredList(STORAGE_KEYS.ORDERS, remaining);

  // Demo orders use numeric ids; only real UUID-backed orders exist remotely.
  if (isSupabaseConfigured && supabase && isValidUUID(orderId)) {
    try {
      await withTimeout(
        supabase.from('orders').delete().eq('id', orderId)
      );
    } catch (e) {
      console.warn('Supabase delete order error:', e);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('sc:orders_updated', {
        detail: { deletedOrderId: orderId, retailerId: target?.retailer_id }
      })
    );
  }

  return { success: true, deletedOrder: target };
};

// ==========================================
// 4. ADMIN REVENUE ANALYTICS AGGREGATION
// ==========================================

export const getRevenueAnalytics = async () => {
  const [orders, shops] = await Promise.all([getOrders(), getShops()]);

  const shopMap = {};
  shops.forEach((s) => {
    shopMap[s.id] = {
      id: s.id,
      shop_name: s.shop_name,
      department: s.department || s.category,
      accent_color: s.accent_color || '#ea580c',
      totalRevenue: 0,
      completedOrdersCount: 0,
      totalOrdersCount: 0
    };
  });

  let mallTotalRevenue = 0;
  let totalCompletedOrders = 0;
  let activePendingOrders = 0;

  orders.forEach((order) => {
    const retailerId = order.retailer_id;
    if (!shopMap[retailerId]) {
      shopMap[retailerId] = {
        id: retailerId,
        shop_name: `Shop (${retailerId})`,
        department: 'General',
        accent_color: '#8b5cf6',
        totalRevenue: 0,
        completedOrdersCount: 0,
        totalOrdersCount: 0
      };
    }

    shopMap[retailerId].totalOrdersCount += 1;

    if (order.status === 'Completed') {
      const amount = Number(order.total_price) || 0;
      shopMap[retailerId].totalRevenue += amount;
      shopMap[retailerId].completedOrdersCount += 1;
      mallTotalRevenue += amount;
      totalCompletedOrders += 1;
    } else if (order.status === 'Pending' || order.status === 'Preparing') {
      activePendingOrders += 1;
    }
  });

  const shopStats = Object.values(shopMap).sort((a, b) => b.totalRevenue - a.totalRevenue);
  const avgOrderValue = totalCompletedOrders > 0 ? (mallTotalRevenue / totalCompletedOrders) : 0;

  return {
    mallTotalRevenue,
    totalCompletedOrders,
    activePendingOrders,
    totalOrdersPlaced: orders.length,
    totalShopsCount: shops.length,
    avgOrderValue,
    shopStats
  };
};

// ==========================================
// 5. REALTIME SUBSCRIPTION
// ==========================================

export const subscribeToOrders = (onUpdate, retailerId = null) => {
  const handleCustomEvent = (e) => {
    onUpdate(e.detail);
  };

  // Cross-tab fallback for demo/local orders: another tab writing orders to
  // localStorage notifies this tab, so a customer PIN confirmation appears on
  // the retailer dashboard without a manual refresh.
  const handleStorageEvent = (e) => {
    if (e.key === STORAGE_KEYS.ORDERS) {
      onUpdate({ storageSync: true });
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('sc:orders_updated', handleCustomEvent);
    window.addEventListener('storage', handleStorageEvent);
  }

  let supabaseChannel = null;
  if (isSupabaseConfigured && supabase) {
    try {
      supabaseChannel = supabase
        .channel(`public:orders:${retailerId || 'all'}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
          onUpdate(payload);
        })
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscription fallback to events:', e);
    }
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('sc:orders_updated', handleCustomEvent);
      window.removeEventListener('storage', handleStorageEvent);
    }
    if (supabaseChannel && supabase) {
      supabase.removeChannel(supabaseChannel);
    }
  };
};

// ==========================================
// 6. PRODUCT REVIEWS (SYNC & ASYNC)
// ==========================================

export const getReviewsSync = (productId = null, retailerId = null) => {
  const allReviews = getStoredList(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS || []);
  return allReviews.filter((r) => {
    const matchesProduct = !productId || String(r.product_id) === String(productId);
    const matchesRetailer = !retailerId || String(r.retailer_id) === String(retailerId);
    return matchesProduct && matchesRetailer;
  });
};

export const getReviews = async (productId = null, retailerId = null) => {
  return getReviewsSync(productId, retailerId);
};

export const getProductRatingSummary = (productId) => {
  const productReviews = getReviewsSync(productId);
  if (productReviews.length === 0) {
    return { average: 5.0, count: 0, reviews: [] };
  }
  const sum = productReviews.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
  const average = Number((sum / productReviews.length).toFixed(1));
  return { average, count: productReviews.length, reviews: productReviews };
};

export const addReview = async (reviewData) => {
  const newReview = {
    id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    product_id: reviewData.productId || reviewData.product_id,
    retailer_id: reviewData.retailerId || reviewData.retailer_id || '',
    user_name: (reviewData.userName || reviewData.user_name || 'Verified Shopper').trim(),
    user_email: (reviewData.userEmail || reviewData.user_email || '').trim(),
    rating: Number(reviewData.rating) || 5,
    description: (reviewData.description || reviewData.review || '').trim(),
    created_at: new Date().toISOString()
  };

  const currentReviews = getStoredList(STORAGE_KEYS.REVIEWS, INITIAL_REVIEWS || []);
  const updatedReviews = [newReview, ...currentReviews];
  setStoredList(STORAGE_KEYS.REVIEWS, updatedReviews);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:reviews_updated', {
      detail: { review: newReview, productId: newReview.product_id, retailerId: newReview.retailer_id }
    }));
  }

  return newReview;
};

export const subscribeToReviews = (onUpdate, productId = null, retailerId = null) => {
  const handleCustomEvent = (e) => {
    const detail = e.detail;
    if (!detail) return;
    if (productId && String(detail.productId) !== String(productId)) return;
    if (retailerId && String(detail.retailerId) !== String(retailerId)) return;
    onUpdate(detail);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('sc:reviews_updated', handleCustomEvent);
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('sc:reviews_updated', handleCustomEvent);
    }
  };
};

/* ============================================================
   RETAILER STORE REGISTRATION APPLICATIONS
   ============================================================ */

// Helper to generate a valid RFC 4122 v4 UUID for PostgreSQL UUID columns
export const generateUUID = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const isValidUUID = (val) => {
  if (!val || typeof val !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(val);
};

export const getStoreApplicationsSync = () => {
  return getStoredList(STORAGE_KEYS.APPLICATIONS, []);
};

export const getStoreApplications = async () => {
  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await withTimeout(
        supabase.from('store_applications').select('*').order('created_at', { ascending: false })
      );
      if (!error && Array.isArray(data)) {
        // Merge Supabase applications with any local applications to ensure NO application is ever lost
        const localApps = getStoreApplicationsSync();
        const mergedMap = new Map();

        // 1. Add Supabase applications
        data.forEach((app) => mergedMap.set(String(app.id), app));

        // 2. Preserve any local applications not yet in Supabase
        for (const localApp of localApps) {
          if (!mergedMap.has(String(localApp.id))) {
            const validApp = {
              ...localApp,
              id: isValidUUID(localApp.id) ? localApp.id : generateUUID()
            };
            mergedMap.set(String(validApp.id), validApp);
            // Sync to Supabase in background
            supabase
              .from('store_applications')
              .insert([validApp])
              .then(() => {})
              .catch(() => {});
          }
        }

        const mergedList = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );

        setStoredList(STORAGE_KEYS.APPLICATIONS, mergedList);
        return mergedList;
      }
    } catch (err) {
      console.warn('Failed to fetch applications from Supabase, using storage fallback:', err);
    }
  }
  return getStoreApplicationsSync();
};

export const submitStoreApplication = async (applicationData) => {
  const appId = generateUUID();
  const newApp = {
    id: appId,
    applicant_name: (applicationData.applicantName || applicationData.applicant_name || '').trim(),
    phone: (applicationData.phone || '').trim(),
    email: (applicationData.email || '').trim(),
    store_name: (applicationData.storeName || applicationData.store_name || '').trim(),
    department: (applicationData.department || 'Fashion & Apparel').trim(),
    description: (applicationData.description || '').trim(),
    status: 'Pending',
    created_at: new Date().toISOString()
  };

  const existing = getStoreApplicationsSync();
  const updated = [newApp, ...existing.filter((a) => String(a.id) !== String(newApp.id))];
  setStoredList(STORAGE_KEYS.APPLICATIONS, updated);

  if (isSupabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase
        .from('store_applications')
        .insert([newApp])
        .select();

      if (error) {
        console.error('Failed to insert store application into Supabase:', error);
      } else if (data && data[0]) {
        newApp.id = data[0].id;
        newApp.created_at = data[0].created_at || newApp.created_at;
      }
    } catch (err) {
      console.warn('Could not sync application to Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:applications_updated', { detail: newApp }));
  }

  return newApp;
};

export const updateStoreApplicationStatus = async (applicationId, newStatus) => {
  const existing = getStoreApplicationsSync();
  const updated = existing.map((app) =>
    String(app.id) === String(applicationId) ? { ...app, status: newStatus } : app
  );
  setStoredList(STORAGE_KEYS.APPLICATIONS, updated);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase
        .from('store_applications')
        .update({ status: newStatus })
        .eq('id', applicationId);
    } catch (err) {
      console.warn('Could not update application status in Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:applications_updated', { detail: { id: applicationId, status: newStatus } }));
  }

  return updated;
};

export const deleteStoreApplication = async (applicationId) => {
  const existing = getStoreApplicationsSync();
  const updated = existing.filter((app) => String(app.id) !== String(applicationId));
  setStoredList(STORAGE_KEYS.APPLICATIONS, updated);

  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.from('store_applications').delete().eq('id', applicationId);
    } catch (err) {
      console.warn('Could not delete application from Supabase:', err);
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sc:applications_updated', { detail: { id: applicationId, deleted: true } }));
  }

  return updated;
};

export const subscribeToApplications = (onUpdate) => {
  const handleCustomEvent = (e) => {
    onUpdate(e.detail);
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('sc:applications_updated', handleCustomEvent);
  }

  let supabaseChannel = null;
  if (isSupabaseConfigured && supabase) {
    try {
      supabaseChannel = supabase
        .channel('public:store_applications')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_applications' }, (payload) => {
          onUpdate(payload);
        })
        .subscribe();
    } catch (e) {
      console.warn('Realtime applications subscription fallback to events:', e);
    }
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('sc:applications_updated', handleCustomEvent);
    }
    if (supabaseChannel && supabase) {
      supabase.removeChannel(supabaseChannel);
    }
  };
};

