import React, { useState, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate
} from 'react-router-dom';
import Welcome from './Components/Welcome';
import MallDirectory from './Components/Customer/MallDirectory';
import StorefrontDetail from './Components/Customer/StorefrontDetail';
import CartDrawer from './Components/Customer/CartDrawer';
import CheckoutModal from './Components/Customer/CheckoutModal';
import OrderReceiptModal from './Components/Customer/OrderReceiptModal';
import OrderTrackerModal from './Components/Customer/OrderTrackerModal';
import RetailerLogin from './Components/Retailer/RetailerLogin';
import RetailerDashboard from './Components/Retailer/RetailerDashboard';
import AdminLogin from './Components/Admin/AdminLogin';
import AdminDashboard from './Components/Admin/AdminDashboard';
import ResetPassword from './Components/Shared/ResetPassword';
import { RequireAdmin, RequireRetailer } from './Components/Shared/RouteGuards';
import {
  isAuthConfigured,
  ensureProfile,
  signOutAuth,
  subscribeToAuth,
  profileToAdmin,
  profileToRetailer
} from './Services/authService';
import { supabase, getInitialAuthHash } from './supabaseClient';
import './CSS/App.css';
import './CSS/mall.css';

// Global scroll restoration helper on route navigation
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

// If Supabase falls back to the Site URL, a recovery/error hash can land on
// the home page. Route it to the reset screen so the user sees a real state.
function AuthHashHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    const hash = getInitialAuthHash();
    if (!hash) return;

    let params;
    try {
      params = new URLSearchParams(hash.replace(/^#/, ''));
    } catch (e) {
      return;
    }

    const error = params.get('error_description') || params.get('error');
    if (error) {
      navigate(`/reset-password?error=${encodeURIComponent(error)}`, { replace: true });
      return;
    }

    const isRecovery =
      params.get('type') === 'recovery' && params.get('access_token');
    if (isRecovery && window.location.pathname !== '/reset-password') {
      // Keep the hash intact; supabase-js needs the token to open the session.
      window.location.replace(
        `${window.location.origin}/reset-password${window.location.hash}`
      );
    }
  }, [navigate]);

  return null;
}

// Route-aware isolated theme synchronizer
function RouteThemeManager({ currentRetailer }) {
  const { pathname } = useLocation();

  useEffect(() => {
    let targetTheme = 'light';

    if (pathname === '/') {
      // 1. Welcome screen is strictly in light mode
      targetTheme = 'light';
    } else if (pathname.startsWith('/retailer')) {
      // 2. Retailer panel: strictly scoped to this specific retailer's store panel
      const shopId = currentRetailer?.id;
      const retailerKey = shopId ? `sc_retailer_theme_${shopId}` : null;
      targetTheme = (retailerKey && localStorage.getItem(retailerKey)) || 'light';
    } else if (pathname.startsWith('/admin')) {
      // 3. Admin panel: strictly scoped to admin operations
      targetTheme = localStorage.getItem('sc_admin_theme') || 'light';
    } else if (pathname.startsWith('/mall') || pathname.startsWith('/store')) {
      // 4. Customer Mall directory & store catalogs: strictly scoped to customer
      targetTheme = localStorage.getItem('sc_customer_theme') || 'light';
    } else {
      targetTheme = 'light';
    }

    document.documentElement.setAttribute('data-theme', targetTheme);
  }, [pathname, currentRetailer]);

  return null;
}

function App() {

  // Shopping cart state with localStorage persistence
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('sc_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Authoritative auth state is derived from the Supabase session, never localStorage.
  const [authHydrated, setAuthHydrated] = useState(false);
  const [currentRetailer, setCurrentRetailer] = useState(null);
  const [adminUser, setAdminUser] = useState(null);

  // Real-time session liked items / favorites
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = sessionStorage.getItem('sc_session_liked_items');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  // Drawer / Modals for Storefront view
  const [isStoreCartOpen, setIsStoreCartOpen] = useState(false);
  const [isStoreCheckoutOpen, setIsStoreCheckoutOpen] = useState(false);
  const [storeReceiptOrder, setStoreReceiptOrder] = useState(null);
  const [storeTrackedOrder, setStoreTrackedOrder] = useState(null);
  const [isStoreTrackerOpen, setIsStoreTrackerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('sc_cart_v1', JSON.stringify(cart));
    } catch (e) {}
  }, [cart]);

  useEffect(() => {
    try {
      sessionStorage.setItem('sc_session_liked_items', JSON.stringify(favorites));
    } catch (e) {}
  }, [favorites]);

  // Restore the verified Supabase session on load and keep state in sync with it.
  useEffect(() => {
    // Older builds trusted client-written role flags; remove them on sight.
    try {
      localStorage.removeItem('sc_admin_user');
      localStorage.removeItem('sc_active_retailer');
    } catch (e) {}

    if (!isAuthConfigured || !supabase) {
      setAuthHydrated(true);
      return undefined;
    }

    let active = true;

    const applySession = async (session) => {
      if (!session?.user) {
        if (active) {
          // Keep an explicitly opened demo terminal alive; it is local-only
          // and never backed by a Supabase session.
          setCurrentRetailer((current) => (current?.isDemo ? current : null));
          setAdminUser(null);
        }
        return;
      }

      try {
        const profile = await ensureProfile(session.user);
        if (!active) return;

        if (profile?.role === 'admin') {
          setAdminUser(profileToAdmin(profile, session.user));
          setCurrentRetailer(null);
        } else {
          setCurrentRetailer(profileToRetailer(profile, session.user));
          setAdminUser(null);
        }
      } catch (error) {
        console.warn('Could not hydrate profile for session:', error);
        if (active) {
          setCurrentRetailer(null);
          setAdminUser(null);
        }
      }
    };

    supabase.auth
      .getSession()
      .then(({ data }) => applySession(data?.session))
      .catch((error) => console.warn('Session restore failed:', error))
      .finally(() => {
        if (active) setAuthHydrated(true);
      });

    const unsubscribe = subscribeToAuth((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      // Defer Supabase calls out of the auth callback to avoid deadlocks.
      setTimeout(() => applySession(session), 0);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleToggleFavorite = (product, shop) => {
    setFavorites((prev) => {
      const exists = prev.some((item) => String(item.id) === String(product.id));
      if (exists) {
        return prev.filter((item) => String(item.id) !== String(product.id));
      } else {
        return [
          ...prev,
          {
            ...product,
            shop_name: product.shop_name || shop?.shop_name || 'Verified Store'
          }
        ];
      }
    });
  };

  const handleRemoveFavorite = (productId) => {
    setFavorites((prev) => prev.filter((item) => String(item.id) !== String(productId)));
  };

  const handleAddToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => String(item.id) === String(product.id));
      if (existing) {
        return prev.map((item) =>
          String(item.id) === String(product.id)
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const handleUpdateQty = (productId, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(productId);
      return;
    }
    setCart((prev) =>
      prev.map((item) => (String(item.id) === String(productId) ? { ...item, quantity: newQty } : item))
    );
  };

  const handleRemoveItem = (productId) => {
    setCart((prev) => prev.filter((item) => String(item.id) !== String(productId)));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleRetailerLogin = (retailer) => {
    setAdminUser(null);
    setCurrentRetailer(retailer);
  };

  const handleRetailerLogout = async () => {
    setCurrentRetailer(null);
    await signOutAuth();
  };

  const handleAdminLogin = (user) => {
    setCurrentRetailer(null);
    setAdminUser(user);
  };

  const handleAdminLogout = async () => {
    setAdminUser(null);
    await signOutAuth();
  };

  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthHashHandler />
      <RouteThemeManager currentRetailer={currentRetailer} />
      <div className="App">
        <Routes>
          {/* 1. Warming Welcome Screen */}
          <Route path="/" element={<Welcome />} />

          {/* 2. Public Customer Digital Mall Directory */}
          <Route
            path="/mall"
            element={
              <MallDirectory
                cart={cart}
                onAddToCart={handleAddToCart}
                onUpdateQty={handleUpdateQty}
                onRemoveItem={handleRemoveItem}
                onClearCart={handleClearCart}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                onRemoveFavorite={handleRemoveFavorite}
              />
            }
          />

          {/* Individual Storefront Catalog */}
          <Route
            path="/store/:storeId"
            element={
              <>
                <StorefrontDetail
                  cart={cart}
                  onAddToCart={handleAddToCart}
                  onOpenCart={() => setIsStoreCartOpen(true)}
                  favorites={favorites}
                  onToggleFavorite={handleToggleFavorite}
                  onRemoveFavorite={handleRemoveFavorite}
                  onOpenTracker={() => {
                    setStoreTrackedOrder(null); // Explicitly prompt for Ticket ID on navbar click
                    setIsStoreTrackerOpen(true);
                  }}
                />
                <CartDrawer
                  isOpen={isStoreCartOpen}
                  onClose={() => setIsStoreCartOpen(false)}
                  cart={cart}
                  onUpdateQty={handleUpdateQty}
                  onRemoveItem={handleRemoveItem}
                  onOpenCheckout={() => setIsStoreCheckoutOpen(true)}
                />
                <CheckoutModal
                  isOpen={isStoreCheckoutOpen}
                  onClose={() => setIsStoreCheckoutOpen(false)}
                  cart={cart}
                  onOrderSuccess={(order) => {
                    handleClearCart();
                    setStoreReceiptOrder(order);
                  }}
                />
                <OrderReceiptModal
                  isOpen={Boolean(storeReceiptOrder)}
                  onClose={() => setStoreReceiptOrder(null)}
                  order={storeReceiptOrder}
                  onTrackOrder={(order) => {
                    setStoreTrackedOrder(order);
                    setIsStoreTrackerOpen(true);
                  }}
                />
                <OrderTrackerModal
                  isOpen={isStoreTrackerOpen}
                  onClose={() => {
                    setIsStoreTrackerOpen(false);
                    setStoreTrackedOrder(null);
                  }}
                  initialOrder={storeTrackedOrder}
                  requireLookup={!storeTrackedOrder}
                />
              </>
            }
          />

          {/* Shared password recovery screen (email link lands here) */}
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* 2. Retailer Vendor Portal (Login Required) */}
          <Route
            path="/retailer/login"
            element={<RetailerLogin onLoginSuccess={handleRetailerLogin} />}
          />
          <Route
            path="/retailer"
            element={
              <RequireRetailer hydrated={authHydrated} user={currentRetailer}>
                <RetailerDashboard
                  currentRetailer={currentRetailer}
                  onLogout={handleRetailerLogout}
                />
              </RequireRetailer>
            }
          />

          {/* 3. Global Mall Admin Command Center */}
          <Route
            path="/admin/login"
            element={<AdminLogin onLoginSuccess={handleAdminLogin} />}
          />
          <Route
            path="/admin"
            element={
              <RequireAdmin hydrated={authHydrated} user={adminUser}>
                <AdminDashboard
                  adminUser={adminUser}
                  onLogout={handleAdminLogout}
                />
              </RequireAdmin>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
