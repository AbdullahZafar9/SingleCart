jest.mock('../supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: { from: jest.fn() }
}));

import { supabase } from '../supabaseClient';
import {
  initializeLocalStorage,
  getShops,
  getProducts,
  getOrders,
  saveProduct,
  placeOrder,
  findOrderByIdOrPhone,
  confirmOrderDeliveryWithPin,
  toggleProductStock,
  deleteProduct
} from './mallStore';
import {
  INITIAL_SHOPS,
  INITIAL_PRODUCTS,
  INITIAL_ORDERS
} from './initialMallData';

const PRODUCTS_KEY = 'sc_products_v28';
const ORDERS_KEY = 'sc_orders_v10';
const RETAILER_UUID = '4ab484d1-97d0-406d-8cd6-807ac95aabbe';

/**
 * Minimal chainable Supabase query mock. The real client returns a thenable
 * builder from select/order/eq/etc., so the mock must behave the same way.
 */
const buildQuery = (result) => {
  const query = {};
  ['select', 'order', 'eq', 'limit', 'ilike', 'update', 'insert', 'delete'].forEach(
    (method) => {
      query[method] = jest.fn(() => query);
    }
  );
  query.maybeSingle = jest.fn(() => Promise.resolve(result));
  query.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject);
  query.catch = (reject) => Promise.resolve(result).catch(reject);
  return query;
};

const mockTables = (responses = {}) => {
  supabase.from.mockImplementation((table) =>
    buildQuery(responses[table] || { data: [], error: null })
  );
};

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  initializeLocalStorage();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('getShops', () => {
  it('merges real Supabase storefronts with the seeded demo mall', async () => {
    mockTables({
      profiles: {
        data: [
          { id: 'real-1', role: 'retailer', shop_name: 'Real Store' },
          { id: 'admin-1', role: 'admin', shop_name: 'Mall Admin' }
        ],
        error: null
      }
    });

    const shops = await getShops();
    const ids = shops.map((shop) => shop.id);

    expect(shops).toHaveLength(INITIAL_SHOPS.length + 1);
    expect(ids).toContain('real-1');
    expect(ids).not.toContain('admin-1');
    INITIAL_SHOPS.forEach((demoShop) => expect(ids).toContain(demoShop.id));
  });

  it('still returns the demo mall when Supabase has no storefronts', async () => {
    mockTables({ profiles: { data: [], error: null } });

    const shops = await getShops();

    expect(shops).toHaveLength(INITIAL_SHOPS.length);
  });

  it('falls back to the demo mall when the profiles query fails', async () => {
    mockTables({ profiles: { data: null, error: { message: 'network down' } } });

    const shops = await getShops();

    expect(shops).toHaveLength(INITIAL_SHOPS.length);
  });

  it('lets a remote storefront override a demo store with the same id', async () => {
    mockTables({
      profiles: {
        data: [{ id: 'retailer-1', role: 'retailer', shop_name: 'Renamed Remote Store' }],
        error: null
      }
    });

    const shops = await getShops();
    const matched = shops.filter((shop) => shop.id === 'retailer-1');

    expect(shops).toHaveLength(INITIAL_SHOPS.length);
    expect(matched).toHaveLength(1);
    expect(matched[0].shop_name).toBe('Renamed Remote Store');
  });
});

describe('getProducts', () => {
  it('merges remote catalog rows with local demo products', async () => {
    mockTables({
      products: {
        data: [{ id: 9001, retailer_id: RETAILER_UUID, name: 'Remote Hoodie' }],
        error: null
      }
    });

    const products = await getProducts();

    expect(products).toHaveLength(INITIAL_PRODUCTS.length + 1);
    expect(products[0]).toMatchObject({ id: 9001, name: 'Remote Hoodie' });
  });

  it('does not query Supabase for a demo storefront', async () => {
    mockTables();

    const products = await getProducts('retailer-1');

    expect(supabase.from).not.toHaveBeenCalled();
    expect(products.length).toBeGreaterThan(0);
    expect(products.every((product) => product.retailer_id === 'retailer-1')).toBe(true);
  });
});

describe('getOrders', () => {
  it('merges remote orders with local orders', async () => {
    mockTables({
      orders: { data: [{ id: 7001, retailer_id: RETAILER_UUID, status: 'Pending' }], error: null }
    });

    const orders = await getOrders();

    expect(orders).toHaveLength(INITIAL_ORDERS.length + 1);
    expect(orders[0]).toMatchObject({ id: 7001, status: 'Pending' });
  });

  it('keeps demo-store orders local instead of querying Supabase', async () => {
    mockTables();

    const orders = await getOrders('retailer-1');

    expect(supabase.from).not.toHaveBeenCalled();
    expect(orders.every((order) => order.retailer_id === 'retailer-1')).toBe(true);
  });
});

describe('saveProduct', () => {
  it('lets Postgres assign the id for a new product in a real store', async () => {
    mockTables({ products: { data: { id: 42 }, error: null } });

    const saved = await saveProduct({
      retailer_id: RETAILER_UUID,
      name: '  Test Tee  ',
      price: '19.99'
    });

    expect(saved.id).toBe(42);
    expect(saved.name).toBe('Test Tee');
    expect(saved.price).toBe(19.99);

    const stored = JSON.parse(localStorage.getItem(PRODUCTS_KEY));
    expect(stored.some((product) => product.id === 42 && product.name === 'Test Tee')).toBe(
      true
    );
  });

  it('never writes a demo store product to Supabase', async () => {
    mockTables();

    const saved = await saveProduct({
      retailer_id: 'retailer-1',
      name: 'Demo Cap',
      price: '12'
    });

    expect(saved.retailer_id).toBe('retailer-1');
    expect(supabase.from).not.toHaveBeenCalled();
  });
});

describe('placeOrder', () => {
  it('syncs real-store orders and adopts the database id', async () => {
    mockTables({ orders: { data: [{ id: 7001 }], error: null } });

    const order = await placeOrder({
      retailer_id: RETAILER_UUID,
      customer_name: 'Ayesha Khan',
      customer_phone: '+92 300 1234567',
      total_price: '54.50',
      items: []
    });

    expect(order.id).toBe(7001);
    expect(order.total_price).toBe(54.5);
    expect(order.tracking_id).toMatch(/^[A-Z]{2,3}-\d{4}$/);

    const stored = JSON.parse(localStorage.getItem(ORDERS_KEY));
    expect(stored[0].id).toBe(7001);
    expect(stored[0].tracking_id).toMatch(/^[A-Z]{2,3}-\d{4}$/);
  });

  it('keeps demo-store orders entirely local', async () => {
    mockTables();

    const order = await placeOrder({
      retailer_id: 'retailer-1',
      customer_name: 'Demo Buyer',
      customer_phone: '03001234567',
      total_price: '10',
      items: []
    });

    expect(typeof order.id).toBe('number');
    expect(order.tracking_id).toMatch(/^KAC-\d{4}$/);
    expect(supabase.from).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(ORDERS_KEY))[0].customer_name).toBe('Demo Buyer');
  });
});

describe('tracking IDs and PIN delivery confirmation', () => {
  it('finds a local order by its alphanumeric tracking ID', async () => {
    mockTables();

    const order = await placeOrder({
      retailer_id: 'retailer-1',
      customer_name: 'Tracking Buyer',
      customer_phone: '03001234567',
      total_price: '10',
      items: []
    });

    const found = await findOrderByIdOrPhone(order.tracking_id);

    expect(found).toMatchObject({
      id: order.id,
      tracking_id: order.tracking_id
    });
  });

  it('only completes delivery when the customer PIN matches', async () => {
    mockTables();

    const order = await placeOrder({
      retailer_id: 'retailer-1',
      customer_name: 'PIN Buyer',
      customer_phone: '03001234567',
      total_price: '10',
      delivery_otp: '4321',
      items: []
    });

    const wrongPin = await confirmOrderDeliveryWithPin(order.id, '0000');
    expect(wrongPin.success).toBe(false);

    const correctPin = await confirmOrderDeliveryWithPin(order.id, '4321');
    expect(correctPin.success).toBe(true);
    expect(correctPin.order.status).toBe('Completed');

    const stored = JSON.parse(localStorage.getItem(ORDERS_KEY));
    expect(stored.find((row) => String(row.id) === String(order.id)).status).toBe('Completed');
  });
});

describe('UUID and numeric id guards', () => {
  it('updates stock only for database-backed numeric product ids', async () => {
    mockTables();

    await toggleProductStock('prod-local', false);
    expect(supabase.from).not.toHaveBeenCalled();

    await toggleProductStock('42', false);
    expect(supabase.from).toHaveBeenCalledWith('products');
  });

  it('deletes remotely only for database-backed numeric product ids', async () => {
    mockTables();

    await deleteProduct('prod-local');
    expect(supabase.from).not.toHaveBeenCalled();

    await deleteProduct('42');
    expect(supabase.from).toHaveBeenCalledWith('products');
  });
});
