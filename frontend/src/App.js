import { useState, useEffect, createContext, useContext } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { format } from "date-fns";
import { 
  Package, Users, ShoppingCart, TrendingUp, AlertTriangle, DollarSign, 
  BarChart3, LogOut, Plus, Edit, Trash2, Eye, EyeOff, Calendar as CalendarIcon,
  Menu, X, Home, Truck, FileText, Bell, Minus, MapPin, CreditCard,
  Clock, CheckCircle, User, Phone, Mail, ChevronRight, Heart, Star
} from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const SHOP_API = `${BACKEND_URL}/api/shop`;

// Default product images
const defaultImages = {
  'Milk': 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400',
  'Curd': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400',
  'Ghee': 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400',
  'Paneer': 'https://images.unsplash.com/photo-1631452180775-37c89bd93bcb?w=400',
  'Pickles': 'https://images.unsplash.com/photo-1589135716294-6b11b6e1b9d3?w=400',
  'default': 'https://images.unsplash.com/photo-1628088062854-d1870b4553da?w=400'
};

// ==========================================
// AUTH CONTEXTS
// ==========================================

// Admin Auth Context
const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('admin_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setUser(response.data);
    } catch (error) {
      localStorage.removeItem('admin_token');
      setToken(null);
      delete axios.defaults.headers.common['Authorization'];
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const response = await axios.post(`${API}/auth/login`, { email, password });
    const { access_token, user } = response.data;
    localStorage.setItem('admin_token', access_token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
    setToken(access_token);
    setUser(user);
    return user;
  };

  const register = async (name, email, password) => {
    const response = await axios.post(`${API}/auth/register`, { name, email, password });
    const { access_token, user } = response.data;
    localStorage.setItem('admin_token', access_token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
    setToken(access_token);
    setUser(user);
    return user;
  };

  const logout = () => {
    localStorage.removeItem('admin_token');
    delete axios.defaults.headers.common['Authorization'];
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// Customer Auth Context
const CustomerAuthContext = createContext(null);
const useCustomerAuth = () => useContext(CustomerAuthContext);

const CustomerAuthProvider = ({ children }) => {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('customer_token'));
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState({ items: [], total: 0 });

  useEffect(() => {
    if (token) {
      fetchCustomer();
      fetchCart();
    } else {
      setLoading(false);
    }
  }, [token]);

  const getAuthHeaders = () => ({ headers: { Authorization: `Bearer ${token}` } });

  const fetchCustomer = async () => {
    try {
      const response = await axios.get(`${SHOP_API}/auth/me`, getAuthHeaders());
      setCustomer(response.data);
    } catch (error) {
      localStorage.removeItem('customer_token');
      setToken(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchCart = async () => {
    try {
      const response = await axios.get(`${SHOP_API}/cart`, getAuthHeaders());
      setCart(response.data);
    } catch (error) {
      console.error('Failed to fetch cart');
    }
  };

  const login = async (email, password) => {
    const response = await axios.post(`${SHOP_API}/auth/login`, { email, password });
    const { access_token, customer } = response.data;
    localStorage.setItem('customer_token', access_token);
    setToken(access_token);
    setCustomer(customer);
    return customer;
  };

  const register = async (name, email, password, phone) => {
    const response = await axios.post(`${SHOP_API}/auth/register`, { name, email, password, phone });
    const { access_token, customer } = response.data;
    localStorage.setItem('customer_token', access_token);
    setToken(access_token);
    setCustomer(customer);
    return customer;
  };

  const logout = () => {
    localStorage.removeItem('customer_token');
    setToken(null);
    setCustomer(null);
    setCart({ items: [], total: 0 });
  };

  const addToCart = async (productId, quantity = 1) => {
    try {
      await axios.post(`${SHOP_API}/cart/add?product_id=${productId}&quantity=${quantity}`, {}, getAuthHeaders());
      await fetchCart();
      toast.success('Added to cart!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add to cart');
    }
  };

  const updateCartItem = async (productId, quantity) => {
    try {
      await axios.put(`${SHOP_API}/cart/update?product_id=${productId}&quantity=${quantity}`, {}, getAuthHeaders());
      await fetchCart();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update cart');
    }
  };

  const clearCart = async () => {
    try {
      await axios.delete(`${SHOP_API}/cart/clear`, getAuthHeaders());
      await fetchCart();
    } catch (error) {
      toast.error('Failed to clear cart');
    }
  };

  return (
    <CustomerAuthContext.Provider value={{
      customer, token, login, register, logout, loading,
      cart, fetchCart, addToCart, updateCartItem, clearCart, getAuthHeaders
    }}>
      {children}
    </CustomerAuthContext.Provider>
  );
};

// ==========================================
// ADMIN COMPONENTS (Keep existing)
// ==========================================

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-emerald-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

// Admin Login Page
const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { if (user) navigate('/dashboard'); }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) { await register(name, email, password); toast.success('Registration successful!'); }
      else { await login(email, password); toast.success('Login successful!'); }
      navigate('/dashboard');
    } catch (error) { toast.error(error.response?.data?.detail || 'Authentication failed'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-100 p-4">
      <Card className="w-full max-w-md shadow-xl" data-testid="auth-card">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-emerald-600 rounded-full flex items-center justify-center mb-4">
            <Package className="w-8 h-8 text-white" />
          </div>
          <CardTitle className="text-2xl text-emerald-800">Freshwala Admin</CardTitle>
          <CardDescription>Inventory Management System</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input id="name" data-testid="name-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter your name" required />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" data-testid="email-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input 
                  id="password" 
                  type={showPassword ? "text" : "password"} 
                  data-testid="password-input" 
                  value={password} 
                  onChange={(e) => setPassword(e.target.value)} 
                  placeholder="Enter your password" 
                  required 
                />
                <button 
                  type="button" 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  onClick={() => setShowPassword(!showPassword)}
                  data-testid="toggle-password-visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" data-testid="submit-btn" disabled={loading}>
              {loading ? 'Please wait...' : (isRegister ? 'Register' : 'Login')}
            </Button>
          </form>
          <div className="mt-4 text-center">
            <button type="button" className="text-emerald-600 hover:underline text-sm" data-testid="toggle-auth-btn" onClick={() => setIsRegister(!isRegister)}>
              {isRegister ? 'Already have an account? Login' : "Don't have an account? Register"}
            </button>
          </div>
          <div className="mt-4 pt-4 border-t text-center">
            <Link to="/shop" className="text-blue-600 hover:underline text-sm">🛒 Go to Customer Shop</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

// Sidebar Component
const Sidebar = ({ isOpen, setIsOpen }) => {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const menuItems = [
    { icon: Home, label: 'Dashboard', path: '/dashboard' },
    { icon: Package, label: 'Products', path: '/products' },
    { icon: Users, label: 'Suppliers', path: '/suppliers' },
    { icon: Truck, label: 'Purchases', path: '/purchases' },
    { icon: ShoppingCart, label: 'Sales', path: '/sales' },
    { icon: BarChart3, label: 'Reports', path: '/reports' },
    { icon: Bell, label: 'Alerts', path: '/alerts' },
    { icon: FileText, label: 'Customer Orders', path: '/customer-orders' },
    { icon: CalendarIcon, label: 'Subscriptions', path: '/subscriptions-manage' },
  ];

  const handleLogout = () => { logout(); navigate('/login'); toast.success('Logged out successfully'); };

  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setIsOpen(false)} />}
      <aside className={`fixed top-0 left-0 z-50 h-full w-64 bg-emerald-800 text-white transform transition-transform duration-300 lg:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-emerald-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center"><Package className="w-6 h-6 text-emerald-600" /></div>
              <span className="font-bold text-lg">Freshwala</span>
            </div>
            <button className="lg:hidden" onClick={() => setIsOpen(false)}><X className="w-6 h-6" /></button>
          </div>
        </div>
        <nav className="p-4 space-y-2">
          {menuItems.map((item) => (
            <button key={item.path} data-testid={`nav-${item.label.toLowerCase().replace(' ', '-')}`}
              onClick={() => { navigate(item.path); setIsOpen(false); }}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${location.pathname === item.path ? 'bg-emerald-600 text-white' : 'hover:bg-emerald-700 text-emerald-100'}`}>
              <item.icon className="w-5 h-5" />{item.label}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-emerald-700">
          <div className="flex items-center gap-3 mb-4 px-4">
            <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center">{user?.name?.charAt(0).toUpperCase()}</div>
            <div className="flex-1 min-w-0"><p className="font-medium truncate">{user?.name}</p><p className="text-xs text-emerald-300 truncate">{user?.email}</p></div>
          </div>
          <Button variant="outline" className="w-full border-emerald-600 text-white hover:bg-emerald-700" data-testid="logout-btn" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />Logout
          </Button>
        </div>
      </aside>
    </>
  );
};

// Layout Component
const Layout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      <div className="lg:ml-64">
        <header className="bg-white shadow-sm border-b px-4 py-3 flex items-center justify-between lg:hidden">
          <button onClick={() => setSidebarOpen(true)} data-testid="menu-btn"><Menu className="w-6 h-6 text-gray-600" /></button>
          <span className="font-bold text-emerald-800">Freshwala</span>
          <div className="w-6" />
        </header>
        <main className="p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};

// Dashboard Page
const DashboardPage = () => {
  const [stats, setStats] = useState(null);
  const [recentSales, setRecentSales] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchDashboardData(); }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsRes, salesRes, lowStockRes] = await Promise.all([
        axios.get(`${API}/dashboard/stats`),
        axios.get(`${API}/dashboard/recent-sales`),
        axios.get(`${API}/dashboard/low-stock-products`)
      ]);
      setStats(statsRes.data);
      setRecentSales(salesRes.data);
      setLowStockProducts(lowStockRes.data);
    } catch (error) { toast.error('Failed to load dashboard data'); }
    finally { setLoading(false); }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  const statCards = [
    { title: 'Total Products', value: stats?.total_products || 0, icon: Package, color: 'bg-blue-500' },
    { title: 'Low Stock Items', value: stats?.low_stock_count || 0, icon: AlertTriangle, color: 'bg-red-500' },
    { title: 'Total Revenue', value: `₹${stats?.total_revenue?.toLocaleString() || 0}`, icon: DollarSign, color: 'bg-emerald-500' },
    { title: 'Total Profit', value: `₹${stats?.total_profit?.toLocaleString() || 0}`, icon: TrendingUp, color: 'bg-purple-500' },
    { title: 'Total Sales', value: stats?.total_sales || 0, icon: ShoppingCart, color: 'bg-orange-500' },
    { title: 'Total Suppliers', value: stats?.total_suppliers || 0, icon: Users, color: 'bg-teal-500' },
  ];

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
        <Badge variant="outline" className="text-emerald-600 border-emerald-600">Stock Value: ₹{stats?.stock_value?.toLocaleString() || 0}</Badge>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((stat, index) => (
          <Card key={index} data-testid={`stat-card-${index}`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div><p className="text-sm text-gray-500">{stat.title}</p><p className="text-2xl font-bold text-gray-800">{stat.value}</p></div>
                <div className={`w-12 h-12 ${stat.color} rounded-full flex items-center justify-center`}><stat.icon className="w-6 h-6 text-white" /></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      {lowStockProducts.length > 0 && (
        <Card className="border-red-200 bg-red-50" data-testid="low-stock-alert">
          <CardHeader className="pb-2"><CardTitle className="text-red-700 flex items-center gap-2"><AlertTriangle className="w-5 h-5" />Low Stock Alert</CardTitle></CardHeader>
          <CardContent><div className="flex flex-wrap gap-2">{lowStockProducts.map((product) => (<Badge key={product.id} variant="destructive" className="text-sm">{product.name}: {product.stock_quantity} {product.unit}</Badge>))}</div></CardContent>
        </Card>
      )}
      <Card data-testid="recent-sales-card">
        <CardHeader><CardTitle>Recent Sales</CardTitle></CardHeader>
        <CardContent>
          {recentSales.length === 0 ? <p className="text-gray-500 text-center py-4">No sales recorded yet</p> : (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Items</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Profit</TableHead></TableRow></TableHeader>
              <TableBody>
                {recentSales.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell>{new Date(sale.created_at).toLocaleDateString()}</TableCell>
                    <TableCell>{sale.customer_name || 'Walk-in'}</TableCell>
                    <TableCell>{sale.items?.length || 0} items</TableCell>
                    <TableCell className="text-right">₹{sale.total_amount?.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-emerald-600">₹{sale.total_profit?.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// Products Page (Admin)
const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formData, setFormData] = useState({ name: '', category: 'Milk', unit: 'liters', price: '', cost_price: '', stock_quantity: '0', low_stock_threshold: '10', description: '', image_url: '' });

  const categories = ['Milk', 'Curd', 'Ghee', 'Paneer', 'Pickles'];
  const units = ['liters', 'kg', 'pieces', 'packets', 'bottles'];

  useEffect(() => { fetchProducts(); }, []);

  const fetchProducts = async () => {
    try { const response = await axios.get(`${API}/products`); setProducts(response.data); }
    catch (error) { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { ...formData, price: parseFloat(formData.price), cost_price: parseFloat(formData.cost_price), stock_quantity: parseFloat(formData.stock_quantity), low_stock_threshold: parseFloat(formData.low_stock_threshold) };
      if (editingProduct) { await axios.put(`${API}/products/${editingProduct.id}`, data); toast.success('Product updated successfully'); }
      else { await axios.post(`${API}/products`, data); toast.success('Product added successfully'); }
      setDialogOpen(false); resetForm(); fetchProducts();
    } catch (error) { toast.error(error.response?.data?.detail || 'Failed to save product'); }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setFormData({ name: product.name, category: product.category, unit: product.unit, price: product.price.toString(), cost_price: product.cost_price.toString(), stock_quantity: product.stock_quantity.toString(), low_stock_threshold: product.low_stock_threshold.toString(), description: product.description || '', image_url: product.image_url || '' });
    setDialogOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try { await axios.delete(`${API}/products/${id}`); toast.success('Product deleted successfully'); fetchProducts(); }
      catch (error) { toast.error('Failed to delete product'); }
    }
  };

  const resetForm = () => { setEditingProduct(null); setFormData({ name: '', category: 'Milk', unit: 'liters', price: '', cost_price: '', stock_quantity: '0', low_stock_threshold: '10', description: '', image_url: '' }); };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="products-page">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Products</h1>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild><Button className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-product-btn"><Plus className="w-4 h-4 mr-2" /> Add Product</Button></DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editingProduct ? 'Edit Product' : 'Add New Product'}</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2"><Label>Product Name</Label><Input value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required data-testid="product-name-input" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Category</Label><Select value={formData.category} onValueChange={(v) => setFormData({...formData, category: v})}><SelectTrigger data-testid="product-category-select"><SelectValue /></SelectTrigger><SelectContent>{categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Unit</Label><Select value={formData.unit} onValueChange={(v) => setFormData({...formData, unit: v})}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{units.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Selling Price (₹)</Label><Input type="number" step="0.01" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} required data-testid="product-price-input" /></div>
                <div className="space-y-2"><Label>Cost Price (₹)</Label><Input type="number" step="0.01" value={formData.cost_price} onChange={(e) => setFormData({...formData, cost_price: e.target.value})} required data-testid="product-cost-input" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label>Stock Quantity</Label><Input type="number" step="0.01" value={formData.stock_quantity} onChange={(e) => setFormData({...formData, stock_quantity: e.target.value})} data-testid="product-stock-input" /></div>
                <div className="space-y-2"><Label>Low Stock Threshold</Label><Input type="number" step="0.01" value={formData.low_stock_threshold} onChange={(e) => setFormData({...formData, low_stock_threshold: e.target.value})} /></div>
              </div>
              <div className="space-y-2"><Label>Image URL (optional)</Label><Input value={formData.image_url} onChange={(e) => setFormData({...formData, image_url: e.target.value})} placeholder="https://..." /></div>
              <div className="space-y-2"><Label>Description</Label><Textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} /></div>
              <DialogFooter><Button type="submit" className="bg-emerald-600 hover:bg-emerald-700" data-testid="save-product-btn">{editingProduct ? 'Update' : 'Add'} Product</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Price</TableHead><TableHead>Cost</TableHead><TableHead>Stock</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {products.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-500">No products found. Add your first product!</TableCell></TableRow> : (
                products.map((product) => (
                  <TableRow key={product.id} data-testid={`product-row-${product.id}`}>
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell><Badge variant="outline">{product.category}</Badge></TableCell>
                    <TableCell>₹{product.price}</TableCell>
                    <TableCell>₹{product.cost_price}</TableCell>
                    <TableCell>{product.stock_quantity} {product.unit}</TableCell>
                    <TableCell>{product.stock_quantity <= product.low_stock_threshold ? <Badge variant="destructive">Low Stock</Badge> : <Badge className="bg-emerald-500">In Stock</Badge>}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(product)} data-testid={`edit-product-${product.id}`}><Edit className="w-4 h-4" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(product.id)} className="text-red-600" data-testid={`delete-product-${product.id}`}><Trash2 className="w-4 h-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

// Placeholder pages for Admin (simplified versions)
const SuppliersPage = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ name: '', contact_person: '', phone: '', email: '', address: '', products_supplied: [] });

  useEffect(() => { fetchSuppliers(); }, []);
  const fetchSuppliers = async () => { try { const res = await axios.get(`${API}/suppliers`); setSuppliers(res.data); } catch(e) { toast.error('Failed'); } finally { setLoading(false); } };
  const handleSubmit = async (e) => { e.preventDefault(); try { await axios.post(`${API}/suppliers`, formData); toast.success('Added!'); setDialogOpen(false); fetchSuppliers(); } catch(e) { toast.error('Failed'); } };
  const handleDelete = async (id) => { if (window.confirm('Delete?')) { try { await axios.delete(`${API}/suppliers/${id}`); toast.success('Deleted'); fetchSuppliers(); } catch(e) { toast.error('Failed'); } } };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="suppliers-page">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Suppliers</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild><Button className="bg-emerald-600 hover:bg-emerald-700"><Plus className="w-4 h-4 mr-2" /> Add Supplier</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Supplier</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Company Name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
              <Input placeholder="Contact Person" value={formData.contact_person} onChange={e => setFormData({...formData, contact_person: e.target.value})} required />
              <Input placeholder="Phone" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} required />
              <Input placeholder="Email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              <Textarea placeholder="Address" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} required />
              <Button type="submit" className="w-full bg-emerald-600">Add Supplier</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {suppliers.map(s => (
          <Card key={s.id}>
            <CardHeader className="pb-2"><CardTitle className="text-lg">{s.name}</CardTitle><CardDescription>{s.contact_person}</CardDescription></CardHeader>
            <CardContent><p className="text-sm text-gray-600">📞 {s.phone}</p><p className="text-sm text-gray-600">📍 {s.address}</p></CardContent>
            <CardFooter><Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleDelete(s.id)}><Trash2 className="w-4 h-4" /></Button></CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
};

const PurchasesPage = () => {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [formData, setFormData] = useState({ supplier_id: '', supplier_name: '', items: [], notes: '' });
  const [currentItem, setCurrentItem] = useState({ product_id: '', product_name: '', quantity: '', unit_cost: '' });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [purchasesRes, suppliersRes, productsRes] = await Promise.all([
        axios.get(`${API}/purchases`),
        axios.get(`${API}/suppliers`),
        axios.get(`${API}/products`)
      ]);
      setPurchases(purchasesRes.data);
      setSuppliers(suppliersRes.data);
      setProducts(productsRes.data);
    } catch (error) { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  const handleSupplierChange = (supplierId) => {
    const supplier = suppliers.find(s => s.id === supplierId);
    setFormData({ ...formData, supplier_id: supplierId, supplier_name: supplier?.name || '' });
  };

  const handleProductSelect = (productId) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setCurrentItem({ ...currentItem, product_id: productId, product_name: product.name, unit_cost: product.cost_price.toString() });
    }
  };

  const addItemToList = () => {
    if (!currentItem.product_id || !currentItem.quantity || !currentItem.unit_cost) {
      toast.error('Please fill all item fields'); return;
    }
    const newItem = {
      product_id: currentItem.product_id,
      product_name: currentItem.product_name,
      quantity: parseFloat(currentItem.quantity),
      unit_cost: parseFloat(currentItem.unit_cost),
      total_cost: parseFloat(currentItem.quantity) * parseFloat(currentItem.unit_cost)
    };
    setFormData({ ...formData, items: [...formData.items, newItem] });
    setCurrentItem({ product_id: '', product_name: '', quantity: '', unit_cost: '' });
  };

  const removeItem = (index) => {
    setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  };

  const getTotalAmount = () => formData.items.reduce((sum, item) => sum + item.total_cost, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.supplier_id) { toast.error('Please select a supplier'); return; }
    if (formData.items.length === 0) { toast.error('Please add at least one item'); return; }
    try {
      await axios.post(`${API}/purchases`, {
        supplier_id: formData.supplier_id,
        supplier_name: formData.supplier_name,
        items: formData.items,
        notes: formData.notes
      });
      toast.success('Purchase recorded successfully! Stock updated.');
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) { toast.error(error.response?.data?.detail || 'Failed to record purchase'); }
  };

  const resetForm = () => {
    setFormData({ supplier_id: '', supplier_name: '', items: [], notes: '' });
    setCurrentItem({ product_id: '', product_name: '', quantity: '', unit_cost: '' });
  };

  const viewPurchase = (purchase) => { setSelectedPurchase(purchase); setViewDialogOpen(true); };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="purchases-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Purchases</h1>
          <p className="text-gray-500">Record and track stock purchases from suppliers</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-purchase-btn">
              <Plus className="w-4 h-4 mr-2" /> Add Purchase
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Record New Purchase</DialogTitle>
              <DialogDescription>Add stock purchase from supplier. This will automatically update inventory.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Supplier *</Label>
                <Select value={formData.supplier_id} onValueChange={handleSupplierChange}>
                  <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                  <SelectContent>
                    {suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <Card className="bg-gray-50">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Add Items</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-4 gap-2">
                    <div className="col-span-2">
                      <Select value={currentItem.product_id} onValueChange={handleProductSelect}>
                        <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                        <SelectContent>
                          {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name} ({p.unit})</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input type="number" placeholder="Qty" value={currentItem.quantity} onChange={e => setCurrentItem({...currentItem, quantity: e.target.value})} />
                    <Input type="number" placeholder="Cost/unit" value={currentItem.unit_cost} onChange={e => setCurrentItem({...currentItem, unit_cost: e.target.value})} />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addItemToList} className="w-full">
                    <Plus className="w-4 h-4 mr-1" /> Add Item
                  </Button>
                </CardContent>
              </Card>

              {formData.items.length > 0 && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Items Added ({formData.items.length})</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Qty</TableHead>
                          <TableHead className="text-right">Cost/Unit</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {formData.items.map((item, index) => (
                          <TableRow key={index}>
                            <TableCell>{item.product_name}</TableCell>
                            <TableCell className="text-right">{item.quantity}</TableCell>
                            <TableCell className="text-right">₹{item.unit_cost}</TableCell>
                            <TableCell className="text-right">₹{item.total_cost.toFixed(2)}</TableCell>
                            <TableCell>
                              <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(index)}>
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-emerald-50 font-bold">
                          <TableCell colSpan={3}>Total Amount</TableCell>
                          <TableCell className="text-right text-emerald-700">₹{getTotalAmount().toFixed(2)}</TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              <div>
                <Label>Notes (Optional)</Label>
                <Textarea placeholder="Invoice number, payment details, etc." value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} />
              </div>

              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={formData.items.length === 0}>
                Record Purchase (₹{getTotalAmount().toFixed(2)})
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Purchases</p>
                <p className="text-2xl font-bold">{purchases.length}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Truck className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="text-2xl font-bold">₹{purchases.reduce((sum, p) => sum + (p.total_amount || 0), 0).toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Suppliers Used</p>
                <p className="text-2xl font-bold">{[...new Set(purchases.map(p => p.supplier_id))].length}</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Purchases Table */}
      <Card>
        <CardHeader>
          <CardTitle>Purchase History</CardTitle>
        </CardHeader>
        <CardContent>
          {purchases.length === 0 ? (
            <div className="text-center py-8">
              <Truck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No purchases recorded yet</p>
              <p className="text-sm text-gray-400">Click "Add Purchase" to record your first purchase</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {purchases.map(purchase => (
                  <TableRow key={purchase.id}>
                    <TableCell>{new Date(purchase.created_at).toLocaleDateString('en-IN')}</TableCell>
                    <TableCell className="font-medium">{purchase.supplier_name}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline">{purchase.items?.length || 0} items</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">₹{purchase.total_amount?.toLocaleString()}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{purchase.notes || '-'}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => viewPurchase(purchase)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Purchase Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Purchase Details</DialogTitle>
            <DialogDescription>
              {selectedPurchase && new Date(selectedPurchase.created_at).toLocaleString('en-IN')}
            </DialogDescription>
          </DialogHeader>
          {selectedPurchase && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-500">Supplier</p>
                <p className="font-semibold">{selectedPurchase.supplier_name}</p>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedPurchase.items?.map((item, i) => (
                    <TableRow key={i}>
                      <TableCell>{item.product_name}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">₹{item.unit_cost}</TableCell>
                      <TableCell className="text-right">₹{item.total_cost?.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-emerald-50 font-bold">
                    <TableCell colSpan={3}>Total</TableCell>
                    <TableCell className="text-right text-emerald-700">₹{selectedPurchase.total_amount?.toLocaleString()}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              {selectedPurchase.notes && (
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Notes</p>
                  <p>{selectedPurchase.notes}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
const SalesPage = () => {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [formData, setFormData] = useState({ items: [], customer_name: '', notes: '' });
  const [currentItem, setCurrentItem] = useState({ product_id: '', product_name: '', quantity: '', unit_price: '', cost_price: 0 });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [salesRes, productsRes] = await Promise.all([
        axios.get(`${API}/sales`),
        axios.get(`${API}/products`)
      ]);
      setSales(salesRes.data);
      setProducts(productsRes.data);
    } catch (error) { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  const handleProductSelect = (productId) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setCurrentItem({ 
        ...currentItem, 
        product_id: productId, 
        product_name: product.name, 
        unit_price: product.price.toString(),
        cost_price: product.cost_price
      });
    }
  };

  const addItemToList = () => {
    if (!currentItem.product_id || !currentItem.quantity || !currentItem.unit_price) {
      toast.error('Please fill all item fields'); return;
    }
    const product = products.find(p => p.id === currentItem.product_id);
    if (product && parseFloat(currentItem.quantity) > product.stock_quantity) {
      toast.error(`Only ${product.stock_quantity} ${product.unit} available in stock`); return;
    }
    const qty = parseFloat(currentItem.quantity);
    const price = parseFloat(currentItem.unit_price);
    const cost = currentItem.cost_price;
    const newItem = {
      product_id: currentItem.product_id,
      product_name: currentItem.product_name,
      quantity: qty,
      unit_price: price,
      cost_price: cost,
      total_price: qty * price,
      profit: (price - cost) * qty
    };
    setFormData({ ...formData, items: [...formData.items, newItem] });
    setCurrentItem({ product_id: '', product_name: '', quantity: '', unit_price: '', cost_price: 0 });
  };

  const removeItem = (index) => {
    setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  };

  const getTotalAmount = () => formData.items.reduce((sum, item) => sum + item.total_price, 0);
  const getTotalProfit = () => formData.items.reduce((sum, item) => sum + item.profit, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.items.length === 0) { toast.error('Please add at least one item'); return; }
    try {
      await axios.post(`${API}/sales`, {
        items: formData.items,
        customer_name: formData.customer_name || null,
        notes: formData.notes || null
      });
      toast.success('Sale recorded successfully! Stock updated.');
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) { toast.error(error.response?.data?.detail || 'Failed to record sale'); }
  };

  const resetForm = () => {
    setFormData({ items: [], customer_name: '', notes: '' });
    setCurrentItem({ product_id: '', product_name: '', quantity: '', unit_price: '', cost_price: 0 });
  };

  const viewSale = (sale) => { setSelectedSale(sale); setViewDialogOpen(true); };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  const totalSalesAmount = sales.reduce((sum, s) => sum + (s.total_amount || 0), 0);
  const totalProfit = sales.reduce((sum, s) => sum + (s.total_profit || 0), 0);
  const shopSales = sales.filter(s => s.source === 'shop').length;
  const adminSales = sales.filter(s => s.source === 'admin').length;

  return (
    <div className="space-y-6" data-testid="sales-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Sales</h1>
          <p className="text-gray-500">Record and track all sales (admin & customer orders)</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700" data-testid="add-sale-btn">
              <Plus className="w-4 h-4 mr-2" /> New Sale
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Record New Sale</DialogTitle>
              <DialogDescription>Add a walk-in sale. Stock will be automatically deducted.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Customer Name (Optional)</Label>
                <Input placeholder="Walk-in customer" value={formData.customer_name} onChange={e => setFormData({...formData, customer_name: e.target.value})} />
              </div>

              <Card className="bg-gray-50">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Add Items</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-4 gap-2">
                    <div className="col-span-2">
                      <Select value={currentItem.product_id} onValueChange={handleProductSelect}>
                        <SelectTrigger><SelectValue placeholder="Select product" /></SelectTrigger>
                        <SelectContent>
                          {products.filter(p => p.stock_quantity > 0).map(p => (
                            <SelectItem key={p.id} value={p.id}>{p.name} (Stock: {p.stock_quantity})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input type="number" placeholder="Qty" value={currentItem.quantity} onChange={e => setCurrentItem({...currentItem, quantity: e.target.value})} />
                    <Input type="number" placeholder="Price" value={currentItem.unit_price} onChange={e => setCurrentItem({...currentItem, unit_price: e.target.value})} />
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={addItemToList} className="w-full">
                    <Plus className="w-4 h-4 mr-1" /> Add Item
                  </Button>
                </CardContent>
              </Card>

              {formData.items.length > 0 && (
                <Card>
                  <CardHeader className="pb-2"><CardTitle className="text-sm">Items ({formData.items.length})</CardTitle></CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead className="text-right">Qty</TableHead>
                          <TableHead className="text-right">Price</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                          <TableHead className="text-right">Profit</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {formData.items.map((item, index) => (
                          <TableRow key={index}>
                            <TableCell>{item.product_name}</TableCell>
                            <TableCell className="text-right">{item.quantity}</TableCell>
                            <TableCell className="text-right">₹{item.unit_price}</TableCell>
                            <TableCell className="text-right">₹{item.total_price.toFixed(2)}</TableCell>
                            <TableCell className="text-right text-emerald-600">₹{item.profit.toFixed(2)}</TableCell>
                            <TableCell>
                              <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(index)}>
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                        <TableRow className="bg-emerald-50 font-bold">
                          <TableCell colSpan={3}>Total</TableCell>
                          <TableCell className="text-right">₹{getTotalAmount().toFixed(2)}</TableCell>
                          <TableCell className="text-right text-emerald-700">₹{getTotalProfit().toFixed(2)}</TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              <div>
                <Label>Notes (Optional)</Label>
                <Textarea placeholder="Any additional notes..." value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} />
              </div>

              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700" disabled={formData.items.length === 0}>
                Record Sale (₹{getTotalAmount().toFixed(2)})
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Sales</p>
                <p className="text-2xl font-bold">{sales.length}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <ShoppingCart className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Revenue</p>
                <p className="text-2xl font-bold">₹{totalSalesAmount.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Profit</p>
                <p className="text-2xl font-bold text-emerald-600">₹{totalProfit.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Shop Orders</p>
                <p className="text-2xl font-bold">{shopSales}</p>
                <p className="text-xs text-gray-400">Admin: {adminSales}</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sales Table */}
      <Card>
        <CardHeader>
          <CardTitle>Sales History</CardTitle>
        </CardHeader>
        <CardContent>
          {sales.length === 0 ? (
            <div className="text-center py-8">
              <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No sales recorded yet</p>
              <p className="text-sm text-gray-400">Click "New Sale" to record your first sale</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sales.map(sale => (
                  <TableRow key={sale.id}>
                    <TableCell>{new Date(sale.created_at).toLocaleDateString('en-IN')}</TableCell>
                    <TableCell className="font-medium">{sale.customer_name || 'Walk-in'}</TableCell>
                    <TableCell>
                      <Badge variant={sale.source === 'shop' ? 'default' : 'secondary'}>
                        {sale.source === 'shop' ? '🛒 Shop' : '👤 Admin'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline">{sale.items?.length || 0} items</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">₹{sale.total_amount?.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-emerald-600 font-semibold">₹{sale.total_profit?.toLocaleString()}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="sm" onClick={() => viewSale(sale)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Sale Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Sale Details</DialogTitle>
            <DialogDescription>
              {selectedSale && new Date(selectedSale.created_at).toLocaleString('en-IN')}
            </DialogDescription>
          </DialogHeader>
          {selectedSale && (
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-1 bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Customer</p>
                  <p className="font-semibold">{selectedSale.customer_name || 'Walk-in'}</p>
                </div>
                <div className="flex-1 bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Source</p>
                  <p className="font-semibold">{selectedSale.source === 'shop' ? '🛒 Online Shop' : '👤 Admin Sale'}</p>
                </div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedSale.items?.map((item, i) => (
                    <TableRow key={i}>
                      <TableCell>{item.product_name}</TableCell>
                      <TableCell className="text-right">{item.quantity}</TableCell>
                      <TableCell className="text-right">₹{item.unit_price}</TableCell>
                      <TableCell className="text-right">₹{item.total_price?.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-gray-50 font-bold">
                    <TableCell colSpan={3}>Total Amount</TableCell>
                    <TableCell className="text-right">₹{selectedSale.total_amount?.toLocaleString()}</TableCell>
                  </TableRow>
                  <TableRow className="bg-emerald-50 font-bold">
                    <TableCell colSpan={3}>Profit</TableCell>
                    <TableCell className="text-right text-emerald-700">₹{selectedSale.total_profit?.toLocaleString()}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              {selectedSale.notes && (
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Notes</p>
                  <p>{selectedSale.notes}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
const ReportsPage = () => {
  const [activeTab, setActiveTab] = useState('sales');
  const [salesReport, setSalesReport] = useState(null);
  const [purchasesReport, setPurchasesReport] = useState(null);
  const [stockReport, setStockReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  useEffect(() => { fetchReports(); }, []);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = {};
      if (dateRange.start) params.start_date = dateRange.start;
      if (dateRange.end) params.end_date = dateRange.end;
      
      const [salesRes, purchasesRes, stockRes] = await Promise.all([
        axios.get(`${API}/reports/sales`, { params }),
        axios.get(`${API}/reports/purchases`, { params }),
        axios.get(`${API}/reports/stock`)
      ]);
      setSalesReport(salesRes.data);
      setPurchasesReport(purchasesRes.data);
      setStockReport(stockRes.data);
    } catch (error) { toast.error('Failed to load reports'); }
    finally { setLoading(false); }
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Reports</h1>
          <p className="text-gray-500">Analyze sales, purchases, and inventory data</p>
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={dateRange.start} onChange={e => setDateRange({...dateRange, start: e.target.value})} className="w-40" />
          <span className="text-gray-400">to</span>
          <Input type="date" value={dateRange.end} onChange={e => setDateRange({...dateRange, end: e.target.value})} className="w-40" />
          <Button onClick={fetchReports} variant="outline">Apply Filter</Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {[
          { id: 'sales', label: 'Sales Report', icon: TrendingUp },
          { id: 'purchases', label: 'Purchases Report', icon: Truck },
          { id: 'stock', label: 'Stock Report', icon: Package }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors ${
              activeTab === tab.id 
                ? 'border-emerald-600 text-emerald-600' 
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sales Report */}
      {activeTab === 'sales' && salesReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Sales</p>
                <p className="text-2xl font-bold">{salesReport.total_sales}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Revenue</p>
                <p className="text-2xl font-bold text-blue-600">₹{salesReport.total_revenue?.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Profit</p>
                <p className="text-2xl font-bold text-emerald-600">₹{salesReport.total_profit?.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Profit Margin</p>
                <p className="text-2xl font-bold text-purple-600">
                  {salesReport.total_revenue > 0 ? ((salesReport.total_profit / salesReport.total_revenue) * 100).toFixed(1) : 0}%
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Daily Sales Trend</CardTitle></CardHeader>
              <CardContent>
                {salesReport.daily?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={salesReport.daily}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tickFormatter={d => d.slice(5)} />
                      <YAxis />
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                      <Legend />
                      <Bar dataKey="revenue" fill="#3b82f6" name="Revenue" />
                      <Bar dataKey="profit" fill="#10b981" name="Profit" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No sales data available</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Sales by Category</CardTitle></CardHeader>
              <CardContent>
                {salesReport.by_category?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={salesReport.by_category}
                        dataKey="value"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                      >
                        {salesReport.by_category.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No category data available</p>}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Purchases Report */}
      {activeTab === 'purchases' && purchasesReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Purchases</p>
                <p className="text-2xl font-bold">{purchasesReport.total_purchases}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Amount</p>
                <p className="text-2xl font-bold text-blue-600">₹{purchasesReport.total_amount?.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Suppliers</p>
                <p className="text-2xl font-bold text-purple-600">{purchasesReport.by_supplier?.length || 0}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Daily Purchases</CardTitle></CardHeader>
              <CardContent>
                {purchasesReport.daily?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={purchasesReport.daily}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tickFormatter={d => d.slice(5)} />
                      <YAxis />
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                      <Bar dataKey="amount" fill="#8b5cf6" name="Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No purchase data available</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Purchases by Supplier</CardTitle></CardHeader>
              <CardContent>
                {purchasesReport.by_supplier?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={purchasesReport.by_supplier}
                        dataKey="value"
                        nameKey="supplier"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ supplier, percent }) => `${supplier} ${(percent * 100).toFixed(0)}%`}
                      >
                        {purchasesReport.by_supplier.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No supplier data available</p>}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Stock Report */}
      {activeTab === 'stock' && stockReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Total Products</p>
                <p className="text-2xl font-bold">{stockReport.products?.length || 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Stock Value</p>
                <p className="text-2xl font-bold text-emerald-600">₹{stockReport.total_value?.toLocaleString()}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-sm text-gray-500">Low Stock Items</p>
                <p className="text-2xl font-bold text-red-600">{stockReport.products?.filter(p => p.low_stock).length || 0}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Stock Value by Category</CardTitle></CardHeader>
              <CardContent>
                {stockReport.by_category?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={stockReport.by_category} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis type="number" />
                      <YAxis dataKey="category" type="category" width={80} />
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                      <Bar dataKey="value" fill="#10b981" name="Value" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No stock data available</p>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Stock Distribution</CardTitle></CardHeader>
              <CardContent>
                {stockReport.by_category?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={stockReport.by_category}
                        dataKey="value"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                      >
                        {stockReport.by_category.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : <p className="text-center text-gray-400 py-8">No category data available</p>}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Product Stock Details</CardTitle></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stockReport.products?.map((product, index) => (
                    <TableRow key={index} className={product.low_stock ? 'bg-red-50' : ''}>
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell>{product.category}</TableCell>
                      <TableCell className="text-right">{product.stock}</TableCell>
                      <TableCell className="text-right">₹{product.value?.toLocaleString()}</TableCell>
                      <TableCell>
                        {product.low_stock ? (
                          <Badge variant="destructive">Low Stock</Badge>
                        ) : (
                          <Badge variant="outline" className="text-emerald-600 border-emerald-600">In Stock</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
const AlertsPage = () => {
  const [alerts, setAlerts] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showResolved, setShowResolved] = useState(false);

  useEffect(() => { fetchData(); }, [showResolved]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [alertsRes, productsRes] = await Promise.all([
        axios.get(`${API}/alerts`, { params: { resolved: showResolved ? undefined : false } }),
        axios.get(`${API}/products`)
      ]);
      setAlerts(alertsRes.data);
      setProducts(productsRes.data);
    } catch (error) { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  const resolveAlert = async (alertId) => {
    try {
      await axios.put(`${API}/alerts/${alertId}/resolve`);
      toast.success('Alert resolved');
      fetchData();
    } catch (error) { toast.error('Failed to resolve alert'); }
  };

  const lowStockProducts = products.filter(p => p.stock_quantity <= p.low_stock_threshold);
  const criticalProducts = lowStockProducts.filter(p => p.stock_quantity === 0);
  const warningProducts = lowStockProducts.filter(p => p.stock_quantity > 0);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="alerts-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Low Stock Alerts</h1>
          <p className="text-gray-500">Monitor and manage inventory levels</p>
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input 
              type="checkbox" 
              checked={showResolved} 
              onChange={e => setShowResolved(e.target.checked)}
              className="rounded border-gray-300"
            />
            Show resolved alerts
          </label>
          <Button onClick={fetchData} variant="outline" size="sm">
            <Bell className="w-4 h-4 mr-2" /> Refresh
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className={criticalProducts.length > 0 ? 'border-red-300 bg-red-50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Out of Stock</p>
                <p className="text-2xl font-bold text-red-600">{criticalProducts.length}</p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className={warningProducts.length > 0 ? 'border-yellow-300 bg-yellow-50' : ''}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Low Stock</p>
                <p className="text-2xl font-bold text-yellow-600">{warningProducts.length}</p>
              </div>
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Active Alerts</p>
                <p className="text-2xl font-bold">{alerts.filter(a => !a.resolved).length}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Bell className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Total Products</p>
                <p className="text-2xl font-bold text-emerald-600">{products.length}</p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <Package className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Critical - Out of Stock */}
      {criticalProducts.length > 0 && (
        <Card className="border-red-300">
          <CardHeader className="bg-red-50 border-b border-red-200">
            <CardTitle className="text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Out of Stock - Immediate Action Required
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Current Stock</TableHead>
                  <TableHead className="text-right">Threshold</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {criticalProducts.map(product => (
                  <TableRow key={product.id} className="bg-red-50">
                    <TableCell className="font-medium">{product.name}</TableCell>
                    <TableCell><Badge variant="outline">{product.category}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Badge variant="destructive">0 {product.unit}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{product.low_stock_threshold} {product.unit}</TableCell>
                    <TableCell>
                      <Link to="/purchases">
                        <Button size="sm" variant="destructive">
                          <Plus className="w-4 h-4 mr-1" /> Order Now
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Warning - Low Stock */}
      {warningProducts.length > 0 && (
        <Card className="border-yellow-300">
          <CardHeader className="bg-yellow-50 border-b border-yellow-200">
            <CardTitle className="text-yellow-700 flex items-center gap-2">
              <Package className="w-5 h-5" />
              Low Stock Warning
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Current Stock</TableHead>
                  <TableHead className="text-right">Threshold</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {warningProducts.map(product => {
                  const percentage = (product.stock_quantity / product.low_stock_threshold) * 100;
                  return (
                    <TableRow key={product.id} className="bg-yellow-50/50">
                      <TableCell className="font-medium">{product.name}</TableCell>
                      <TableCell><Badge variant="outline">{product.category}</Badge></TableCell>
                      <TableCell className="text-right">
                        <span className="text-yellow-700 font-semibold">{product.stock_quantity} {product.unit}</span>
                      </TableCell>
                      <TableCell className="text-right">{product.low_stock_threshold} {product.unit}</TableCell>
                      <TableCell>
                        <div className="w-24 bg-gray-200 rounded-full h-2">
                          <div 
                            className={`h-2 rounded-full ${percentage <= 50 ? 'bg-red-500' : 'bg-yellow-500'}`}
                            style={{ width: `${Math.min(percentage, 100)}%` }}
                          ></div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Link to="/purchases">
                          <Button size="sm" variant="outline" className="text-yellow-700 border-yellow-500 hover:bg-yellow-100">
                            <Plus className="w-4 h-4 mr-1" /> Restock
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* All Good Message */}
      {lowStockProducts.length === 0 && (
        <Card className="border-emerald-300 bg-emerald-50">
          <CardContent className="p-8 text-center">
            <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-emerald-700 mb-2">All Stock Levels OK!</h3>
            <p className="text-emerald-600">All products are above their minimum stock thresholds.</p>
          </CardContent>
        </Card>
      )}

      {/* Alert History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Alert History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <div className="text-center py-8">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">No alerts to display</p>
              <p className="text-sm text-gray-400">Alerts are automatically created when stock falls below threshold</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Stock Level</TableHead>
                  <TableHead className="text-right">Threshold</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map(alert => (
                  <TableRow key={alert.id} className={alert.resolved ? 'bg-gray-50 opacity-60' : ''}>
                    <TableCell>{new Date(alert.created_at).toLocaleDateString('en-IN')}</TableCell>
                    <TableCell className="font-medium">{alert.product_name}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={alert.current_stock === 0 ? 'destructive' : 'secondary'}>
                        {alert.current_stock}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">{alert.threshold}</TableCell>
                    <TableCell>
                      {alert.resolved ? (
                        <Badge variant="outline" className="text-emerald-600 border-emerald-600">
                          <CheckCircle className="w-3 h-3 mr-1" /> Resolved
                        </Badge>
                      ) : (
                        <Badge variant="destructive">Active</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {!alert.resolved && (
                        <Button size="sm" variant="ghost" onClick={() => resolveAlert(alert.id)}>
                          <CheckCircle className="w-4 h-4 mr-1" /> Mark Resolved
                        </Button>
                      )}
                      {alert.resolved && alert.resolved_at && (
                        <span className="text-xs text-gray-400">
                          {new Date(alert.resolved_at).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Quick Tips */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="p-4">
          <h4 className="font-semibold text-blue-800 mb-2">💡 Tips for Managing Stock</h4>
          <ul className="text-sm text-blue-700 space-y-1">
            <li>• Set appropriate thresholds in <Link to="/products" className="underline">Products</Link> based on your sales patterns</li>
            <li>• Record purchases in <Link to="/purchases" className="underline">Purchases</Link> to automatically update stock levels</li>
            <li>• Check <Link to="/reports" className="underline">Reports</Link> to analyze your inventory trends</li>
            <li>• Alerts are automatically created when stock falls below threshold</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};

// Customer Orders Page (Admin)
const CustomerOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchOrders(); }, []);
  const fetchOrders = async () => { try { const res = await axios.get(`${API}/customer-orders`); setOrders(res.data); } catch(e) { toast.error('Failed'); } finally { setLoading(false); } };
  const updateStatus = async (id, status) => { try { await axios.put(`${API}/customer-orders/${id}/status?status=${status}`); toast.success('Updated!'); fetchOrders(); } catch(e) { toast.error('Failed'); } };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Customer Orders</h1>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow><TableHead>Order #</TableHead><TableHead>Customer</TableHead><TableHead>Items</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {orders.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-500">No orders yet</TableCell></TableRow> : orders.map(order => (
                <TableRow key={order.id}>
                  <TableCell className="font-mono">{order.order_number}</TableCell>
                  <TableCell>{order.customer_name}<br/><span className="text-xs text-gray-500">{order.customer_phone}</span></TableCell>
                  <TableCell>{order.items?.length} items</TableCell>
                  <TableCell>₹{order.total_amount}</TableCell>
                  <TableCell><Badge variant={order.payment_status === 'paid' ? 'default' : 'outline'}>{order.payment_status}</Badge></TableCell>
                  <TableCell><Badge>{order.order_status}</Badge></TableCell>
                  <TableCell>
                    <Select value={order.order_status} onValueChange={(v) => updateStatus(order.id, v)}>
                      <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {['placed','confirmed','preparing','out_for_delivery','delivered','cancelled'].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

// ==========================================
// SUBSCRIPTION MANAGEMENT PAGE (Admin)
// ==========================================
const SubscriptionManagePage = () => {
  const [activeTab, setActiveTab] = useState('customers');
  const [customers, setCustomers] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [paymentDialog, setPaymentDialog] = useState({ open: false, customer: null });
  const [invoiceDialog, setInvoiceDialog] = useState({ open: false, bill: null });
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterArea, setFilterArea] = useState('all');
  const [filterTime, setFilterTime] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [formData, setFormData] = useState({
    name: '', phone: '', address: '', area: '',
    buffalo_qty: '0', cow_qty: '0', curd_qty: '0',
    vijaya_toned_qty: '0', vijaya_standard_qty: '0', vijaya_gold_qty: '0',
    buffalo_price: '100', cow_price: '100', curd_price: '120',
    vijaya_toned_price: '60', vijaya_standard_price: '64', vijaya_gold_price: '78',
    delivery_time: 'morning', delivery_frequency: 'daily',
    start_date: new Date().toISOString().split('T')[0], notes: ''
  });

  useEffect(() => { fetchData(); }, [activeTab, selectedDate, selectedMonth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [custRes, summaryRes] = await Promise.all([
        axios.get(`${API}/regular-customers`),
        axios.get(`${API}/regular-customers/summary`)
      ]);
      setCustomers(custRes.data);
      setSummary(summaryRes.data);
      
      if (activeTab === 'deliveries') {
        const delRes = await axios.get(`${API}/daily-deliveries?date=${selectedDate}`);
        setDeliveries(delRes.data);
      }
      if (activeTab === 'bills') {
        const billRes = await axios.get(`${API}/monthly-bills?month=${selectedMonth}`);
        setBills(billRes.data);
      }
    } catch (error) { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = { 
        ...formData, 
        buffalo_qty: parseFloat(formData.buffalo_qty) || 0, 
        cow_qty: parseFloat(formData.cow_qty) || 0, 
        curd_qty: parseFloat(formData.curd_qty) || 0,
        vijaya_toned_qty: parseFloat(formData.vijaya_toned_qty) || 0,
        vijaya_standard_qty: parseFloat(formData.vijaya_standard_qty) || 0,
        vijaya_gold_qty: parseFloat(formData.vijaya_gold_qty) || 0,
        buffalo_price: parseFloat(formData.buffalo_price) || 100,
        cow_price: parseFloat(formData.cow_price) || 100,
        curd_price: parseFloat(formData.curd_price) || 120,
        vijaya_toned_price: parseFloat(formData.vijaya_toned_price) || 60,
        vijaya_standard_price: parseFloat(formData.vijaya_standard_price) || 64,
        vijaya_gold_price: parseFloat(formData.vijaya_gold_price) || 78
      };
      if (editingCustomer) {
        await axios.put(`${API}/regular-customers/${editingCustomer.id}`, data);
        toast.success('Customer updated!');
      } else {
        await axios.post(`${API}/regular-customers`, data);
        toast.success('Customer added!');
      }
      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) { toast.error(error.response?.data?.detail || 'Failed to save'); }
  };

  const resetForm = () => {
    setFormData({ name: '', phone: '', address: '', area: '', buffalo_qty: '0', cow_qty: '0', curd_qty: '0', vijaya_toned_qty: '0', vijaya_standard_qty: '0', vijaya_gold_qty: '0', buffalo_price: '100', cow_price: '100', curd_price: '120', vijaya_toned_price: '60', vijaya_standard_price: '64', vijaya_gold_price: '78', delivery_time: 'morning', delivery_frequency: 'daily', start_date: new Date().toISOString().split('T')[0], notes: '' });
    setEditingCustomer(null);
  };

  const editCustomer = (customer) => {
    setEditingCustomer(customer);
    setFormData({ 
      name: customer.name, 
      phone: customer.phone, 
      address: customer.address || '', 
      area: customer.area || '', 
      buffalo_qty: (customer.buffalo_qty || 0).toString(), 
      cow_qty: (customer.cow_qty || 0).toString(), 
      curd_qty: (customer.curd_qty || 0).toString(),
      vijaya_toned_qty: (customer.vijaya_toned_qty || 0).toString(),
      vijaya_standard_qty: (customer.vijaya_standard_qty || 0).toString(),
      vijaya_gold_qty: (customer.vijaya_gold_qty || 0).toString(),
      buffalo_price: (customer.buffalo_price || 100).toString(),
      cow_price: (customer.cow_price || 100).toString(),
      curd_price: (customer.curd_price || 120).toString(),
      vijaya_toned_price: (customer.vijaya_toned_price || 60).toString(),
      vijaya_standard_price: (customer.vijaya_standard_price || 64).toString(),
      vijaya_gold_price: (customer.vijaya_gold_price || 78).toString(),
      delivery_time: customer.delivery_time || 'morning',
      delivery_frequency: customer.delivery_frequency || 'daily',
      start_date: customer.start_date, 
      notes: customer.notes || '' 
    });
    setDialogOpen(true);
  };

  const deleteCustomer = async (id) => {
    if (!window.confirm('Are you sure you want to delete this customer?')) return;
    try { await axios.delete(`${API}/regular-customers/${id}`); toast.success('Deleted!'); fetchData(); }
    catch (error) { toast.error('Failed to delete'); }
  };

  const toggleStatus = async (customer) => {
    const newStatus = customer.status === 'active' ? 'paused' : 'active';
    try { await axios.put(`${API}/regular-customers/${customer.id}`, { status: newStatus }); toast.success(`Customer ${newStatus}`); fetchData(); }
    catch (error) { toast.error('Failed to update status'); }
  };

  const markAllDeliveries = async () => {
    try {
      const res = await axios.post(`${API}/daily-deliveries/mark-all?date=${selectedDate}`);
      toast.success(res.data.message);
      fetchData();
    } catch (error) { toast.error('Failed to mark deliveries'); }
  };

  const generateBills = async () => {
    try {
      const res = await axios.post(`${API}/monthly-bills/generate?month=${selectedMonth}`);
      toast.success(res.data.message);
      fetchData();
    } catch (error) { toast.error('Failed to generate bills'); }
  };

  const recordPayment = async (customerId, amount, type, month) => {
    try {
      await axios.post(`${API}/payments`, { customer_id: customerId, amount: parseFloat(amount), payment_type: type, month: month });
      toast.success('Payment recorded!');
      setPaymentDialog({ open: false, customer: null });
      fetchData();
    } catch (error) { toast.error('Failed to record payment'); }
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Phone', 'Area', 'Buffalo (L)', 'Cow (L)', 'Curd (L)', 'Buffalo ₹', 'Cow ₹', 'Curd ₹', 'Time', 'Status', 'Advance'];
    const rows = customers.map(c => [c.name, c.phone, c.area || '', c.buffalo_qty || 0, c.cow_qty || 0, c.curd_qty || 0, c.buffalo_price || 100, c.cow_price || 80, c.curd_price || 80, c.delivery_time, c.status, c.advance_balance || 0]);
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `subscription_customers_${new Date().toISOString().split('T')[0]}.csv`; a.click();
    toast.success('Exported to CSV!');
  };

  // Filter and sort customers
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.phone.includes(searchTerm) ||
                          (c.area && c.area.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = filterStatus === 'all' || c.status === filterStatus;
    const matchesArea = filterArea === 'all' || c.area === filterArea;
    const matchesTime = filterTime === 'all' || c.delivery_time === filterTime;
    return matchesSearch && matchesStatus && matchesArea && matchesTime;
  }).sort((a, b) => {
    if (sortBy === 'name') return a.name.localeCompare(b.name);
    if (sortBy === 'area') return (a.area || '').localeCompare(b.area || '');
    if (sortBy === 'quantity') return b.daily_quantity - a.daily_quantity;
    if (sortBy === 'amount') return (b.daily_quantity * b.price_per_liter) - (a.daily_quantity * a.price_per_liter);
    return 0;
  });

  // Get unique areas for filter
  const uniqueAreas = [...new Set(customers.map(c => c.area).filter(Boolean))];

  // Calculate analytics
  const getDailyAmount = (c) => {
    return (c.buffalo_qty || 0) * (c.buffalo_price || 100) + 
           (c.cow_qty || 0) * (c.cow_price || 100) + 
           (c.curd_qty || 0) * (c.curd_price || 120) +
           (c.vijaya_toned_qty || 0) * (c.vijaya_toned_price || 60) +
           (c.vijaya_standard_qty || 0) * (c.vijaya_standard_price || 64) +
           (c.vijaya_gold_qty || 0) * (c.vijaya_gold_price || 78);
  };
  const getTotalQty = (c) => (c.buffalo_qty || 0) + (c.cow_qty || 0) + (c.curd_qty || 0) + (c.vijaya_toned_qty || 0) + (c.vijaya_standard_qty || 0) + (c.vijaya_gold_qty || 0);
  
  const analytics = {
    totalBuffaloQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.buffalo_qty || 0), 0),
    totalCowQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.cow_qty || 0), 0),
    totalCurdQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.curd_qty || 0), 0),
    totalVijayaTonedQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.vijaya_toned_qty || 0), 0),
    totalVijayaStdQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.vijaya_standard_qty || 0), 0),
    totalVijayaGoldQty: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + (c.vijaya_gold_qty || 0), 0),
    totalDailyRevenue: customers.filter(c => c.status === 'active').reduce((sum, c) => sum + getDailyAmount(c), 0),
    dailyCustomers: customers.filter(c => c.delivery_frequency === 'daily').length,
    alternateCustomers: customers.filter(c => c.delivery_frequency === 'alternate').length,
    weeklyCustomers: customers.filter(c => c.delivery_frequency === 'weekly').length,
    morningCustomers: customers.filter(c => c.delivery_time === 'morning').length,
    eveningCustomers: customers.filter(c => c.delivery_time === 'evening').length,
    totalAdvanceBalance: customers.reduce((sum, c) => sum + (c.advance_balance || 0), 0),
    byArea: uniqueAreas.map(area => ({
      area,
      count: customers.filter(c => c.area === area).length,
      amount: customers.filter(c => c.area === area).reduce((sum, c) => sum + getDailyAmount(c), 0)
    })).sort((a, b) => b.count - a.count)
  };

  // Send WhatsApp reminder
  const sendWhatsAppReminder = (customer, bill) => {
    const message = encodeURIComponent(
      `🥛 *Freshwala Monthly Bill*\n\n` +
      `Dear ${customer?.name || bill?.customer_name},\n\n` +
      `Month: ${bill?.month || selectedMonth}\n` +
      `Total Deliveries: ${bill?.total_deliveries || '-'}\n` +
      `Total Quantity: ${bill?.total_quantity || '-'}L\n` +
      `Amount Due: ₹${bill?.final_amount - (bill?.amount_paid || 0)}\n\n` +
      `Please clear your dues at the earliest.\n\n` +
      `Thank you!\n- Freshwala 🥛`
    );
    const phone = customer?.phone || '';
    window.open(`https://wa.me/91${phone}?text=${message}`, '_blank');
  };

  // Print Invoice
  const printInvoice = (bill) => {
    const customer = customers.find(c => c.id === bill.customer_id);
    const invoiceWindow = window.open('', '_blank');
    invoiceWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice - ${bill.customer_name}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; max-width: 800px; margin: 0 auto; }
          .header { text-align: center; border-bottom: 2px solid #10b981; padding-bottom: 20px; margin-bottom: 20px; }
          .header h1 { color: #10b981; margin: 0; }
          .details { display: flex; justify-content: space-between; margin-bottom: 20px; }
          .details div { flex: 1; }
          table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background: #10b981; color: white; }
          .total { font-size: 1.2em; font-weight: bold; text-align: right; margin-top: 20px; }
          .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🥛 FRESHWALA</h1>
          <p>Fresh Dairy Delivery</p>
          <p>📞 8125995777 | 📧 info@freshwala.online</p>
        </div>
        
        <h2 style="text-align: center;">MONTHLY INVOICE</h2>
        
        <div class="details">
          <div>
            <strong>Bill To:</strong><br>
            ${bill.customer_name}<br>
            ${customer?.phone || ''}<br>
            ${customer?.address || ''}
          </div>
          <div style="text-align: right;">
            <strong>Invoice Details:</strong><br>
            Month: ${bill.month}<br>
            Date: ${new Date().toLocaleDateString('en-IN')}<br>
            Status: ${bill.payment_status.toUpperCase()}
          </div>
        </div>
        
        <table>
          <tr>
            <th>Description</th>
            <th>Quantity</th>
            <th>Rate</th>
            <th>Amount</th>
          </tr>
          <tr>
            <td>${customer?.milk_type?.charAt(0).toUpperCase() + customer?.milk_type?.slice(1) || 'Buffalo'} Milk Delivery (${bill.total_deliveries} days)</td>
            <td>${bill.total_quantity} Liters</td>
            <td>₹${customer?.price_per_liter || 100}/L</td>
            <td>₹${bill.total_amount}</td>
          </tr>
          ${bill.advance_used > 0 ? `
          <tr>
            <td colspan="3" style="text-align: right;">Advance Adjusted</td>
            <td style="color: green;">-₹${bill.advance_used}</td>
          </tr>
          ` : ''}
          ${bill.amount_paid > 0 ? `
          <tr>
            <td colspan="3" style="text-align: right;">Amount Paid</td>
            <td style="color: green;">-₹${bill.amount_paid}</td>
          </tr>
          ` : ''}
        </table>
        
        <div class="total">
          <p>Total Amount: ₹${bill.total_amount}</p>
          ${bill.advance_used > 0 ? `<p>Advance Used: -₹${bill.advance_used}</p>` : ''}
          ${bill.amount_paid > 0 ? `<p>Amount Paid: -₹${bill.amount_paid}</p>` : ''}
          <p style="color: ${bill.payment_status === 'paid' ? '#10b981' : '#ef4444'};">
            Balance Due: ₹${bill.final_amount - (bill.amount_paid || 0)}
          </p>
        </div>
        
        <div class="footer">
          <p>Thank you for choosing Freshwala! 🥛</p>
          <p>For queries, contact us at 8125995777</p>
        </div>
        
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `);
    invoiceWindow.document.close();
  };

  // Bulk actions
  const bulkPauseAll = async () => {
    if (!window.confirm('Pause all active customers?')) return;
    for (const c of customers.filter(c => c.status === 'active')) {
      await axios.put(`${API}/regular-customers/${c.id}`, { status: 'paused' });
    }
    toast.success('All customers paused');
    fetchData();
  };

  const bulkResumeAll = async () => {
    if (!window.confirm('Resume all paused customers?')) return;
    for (const c of customers.filter(c => c.status === 'paused')) {
      await axios.put(`${API}/regular-customers/${c.id}`, { status: 'active' });
    }
    toast.success('All customers resumed');
    fetchData();
  };

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div></div>;

  return (
    <div className="space-y-6" data-testid="subscription-manage-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Subscription Customers</h1>
          <p className="text-gray-500">Manage your {summary.total_customers || 0} regular milk subscription customers</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportToCSV}><FileText className="w-4 h-4 mr-2" />Export CSV</Button>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild><Button className="bg-emerald-600 hover:bg-emerald-700"><Plus className="w-4 h-4 mr-2" />Add Customer</Button></DialogTrigger>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editingCustomer ? 'Edit Customer' : 'Add New Customer'}</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2"><Label>Full Name *</Label><Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required /></div>
                  <div><Label>Phone *</Label><Input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} required /></div>
                  <div><Label>Area *</Label><Input value={formData.area} onChange={e => setFormData({...formData, area: e.target.value})} placeholder="e.g., Madhapur" required /></div>
                  <div className="col-span-2"><Label>Address (Optional)</Label><Textarea value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} placeholder="Full address (optional)" /></div>
                  
                  {/* Product Quantities */}
                  <div className="col-span-2 p-3 bg-blue-50 rounded-lg">
                    <Label className="text-blue-800 font-semibold mb-2 block">🥛 Daily Products (Liters)</Label>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label className="text-xs">🐃 Buffalo @₹{formData.buffalo_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.buffalo_qty} onChange={e => setFormData({...formData, buffalo_qty: e.target.value})} />
                      </div>
                      <div>
                        <Label className="text-xs">🐄 Cow @₹{formData.cow_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.cow_qty} onChange={e => setFormData({...formData, cow_qty: e.target.value})} />
                      </div>
                      <div>
                        <Label className="text-xs">🥣 Curd @₹{formData.curd_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.curd_qty} onChange={e => setFormData({...formData, curd_qty: e.target.value})} />
                      </div>
                      <div>
                        <Label className="text-xs">📦 Vijaya Toned @₹{formData.vijaya_toned_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.vijaya_toned_qty} onChange={e => setFormData({...formData, vijaya_toned_qty: e.target.value})} />
                      </div>
                      <div>
                        <Label className="text-xs">📦 Vijaya Std @₹{formData.vijaya_standard_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.vijaya_standard_qty} onChange={e => setFormData({...formData, vijaya_standard_qty: e.target.value})} />
                      </div>
                      <div>
                        <Label className="text-xs">📦 Vijaya Gold @₹{formData.vijaya_gold_price}</Label>
                        <Input type="number" step="0.5" min="0" value={formData.vijaya_gold_qty} onChange={e => setFormData({...formData, vijaya_gold_qty: e.target.value})} />
                      </div>
                    </div>
                  </div>
                  
                  <div><Label>Delivery Time</Label>
                    <Select value={formData.delivery_time} onValueChange={v => setFormData({...formData, delivery_time: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="morning">🌅 Morning (7-9 AM)</SelectItem><SelectItem value="evening">🌆 Evening (7-8 PM)</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div><Label>Delivery Frequency</Label>
                    <Select value={formData.delivery_frequency} onValueChange={v => setFormData({...formData, delivery_frequency: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">📅 Daily</SelectItem>
                        <SelectItem value="alternate">🔄 Alternate Days</SelectItem>
                        <SelectItem value="weekly">📆 Weekly (Sunday)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Start Date</Label><Input type="date" value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} required /></div>
                  <div className="col-span-2"><Label>Notes</Label><Textarea value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Any special instructions..." /></div>
                </div>
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700">{editingCustomer ? 'Update Customer' : 'Add Customer'}</Button>
              </form>
                    <Select value={formData.delivery_time} onValueChange={v => setFormData({...formData, delivery_time: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="morning">🌅 Morning (7-9 AM)</SelectItem><SelectItem value="evening">🌆 Evening (7-8 PM)</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div><Label>Start Date</Label><Input type="date" value={formData.start_date} onChange={e => setFormData({...formData, start_date: e.target.value})} required /></div>
                  <div className="col-span-2"><Label>Notes</Label><Textarea value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Any special instructions..." /></div>
                </div>
                <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-700">{editingCustomer ? 'Update Customer' : 'Add Customer'}</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Enhanced Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">Customers</p><p className="text-2xl font-bold">{summary.total_customers || 0}</p><p className="text-xs text-emerald-600">{summary.active_customers || 0} active</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">🐃 Buffalo</p><p className="text-2xl font-bold text-blue-600">{analytics.totalBuffaloQty}L</p><p className="text-xs text-gray-500">/day</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">🐄 Cow</p><p className="text-2xl font-bold text-emerald-600">{analytics.totalCowQty}L</p><p className="text-xs text-gray-500">/day</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">🥣 Curd</p><p className="text-2xl font-bold text-orange-600">{analytics.totalCurdQty}L</p><p className="text-xs text-gray-500">/day</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">Daily Revenue</p><p className="text-2xl font-bold text-emerald-600">₹{analytics.totalDailyRevenue.toLocaleString()}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-sm text-gray-500">Advance</p><p className="text-2xl font-bold text-purple-600">₹{analytics.totalAdvanceBalance.toLocaleString()}</p></CardContent></Card>
        <Card className="border-red-300"><CardContent className="p-4"><p className="text-sm text-gray-500">Pending</p><p className="text-2xl font-bold text-red-600">₹{summary.pending_amount?.toLocaleString() || 0}</p></CardContent></Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b overflow-x-auto">
        {[
          { id: 'customers', label: 'Customers', icon: Users }, 
          { id: 'deliveries', label: 'Daily Deliveries', icon: Truck }, 
          { id: 'bills', label: 'Monthly Bills', icon: FileText },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 }
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors whitespace-nowrap ${activeTab === tab.id ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {/* Customers Tab */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          {/* Search and Filters */}
          <div className="flex flex-wrap gap-3 items-center bg-gray-50 p-4 rounded-lg">
            <div className="flex-1 min-w-[200px]">
              <Input placeholder="🔍 Search by name, phone, area..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="paused">Paused</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterArea} onValueChange={setFilterArea}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Area" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Areas</SelectItem>
                {uniqueAreas.map(area => <SelectItem key={area} value={area}>{area}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterTime} onValueChange={setFilterTime}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Time" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Times</SelectItem>
                <SelectItem value="morning">🌅 Morning</SelectItem>
                <SelectItem value="evening">🌆 Evening</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Sort" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="name">Name</SelectItem>
                <SelectItem value="area">Area</SelectItem>
                <SelectItem value="quantity">Quantity</SelectItem>
                <SelectItem value="amount">Amount</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={bulkPauseAll} title="Pause All">⏸️</Button>
              <Button variant="outline" size="sm" onClick={bulkResumeAll} title="Resume All">▶️</Button>
            </div>
          </div>
          <p className="text-sm text-gray-500">Showing {filteredCustomers.length} of {customers.length} customers</p>
          
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead><TableHead>Contact</TableHead><TableHead>Subscription</TableHead>
                    <TableHead className="text-right">Daily Rate</TableHead><TableHead className="text-right">Advance</TableHead>
                    <TableHead>Status</TableHead><TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-500">No customers found</TableCell></TableRow> : 
                  filteredCustomers.map(customer => (
                    <TableRow key={customer.id} className={customer.status === 'paused' ? 'bg-yellow-50' : ''}>
                      <TableCell>
                        <div className="font-medium">{customer.name}</div>
                        <div className="text-xs text-gray-500">{customer.area}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{customer.phone}</div>
                        <a href={`https://wa.me/91${customer.phone}`} target="_blank" rel="noreferrer" className="text-xs text-green-600 hover:underline">WhatsApp</a>
                      </TableCell>
                      <TableCell>
                        <div className="text-xs space-y-0.5">
                          {(customer.buffalo_qty || 0) > 0 && <span className="inline-block bg-blue-100 px-1 rounded mr-1">🐃{customer.buffalo_qty}L</span>}
                          {(customer.cow_qty || 0) > 0 && <span className="inline-block bg-green-100 px-1 rounded mr-1">🐄{customer.cow_qty}L</span>}
                          {(customer.curd_qty || 0) > 0 && <span className="inline-block bg-yellow-100 px-1 rounded mr-1">🥣{customer.curd_qty}L</span>}
                          {(customer.vijaya_toned_qty || 0) > 0 && <span className="inline-block bg-purple-100 px-1 rounded mr-1">VT{customer.vijaya_toned_qty}L</span>}
                          {(customer.vijaya_standard_qty || 0) > 0 && <span className="inline-block bg-pink-100 px-1 rounded mr-1">VS{customer.vijaya_standard_qty}L</span>}
                          {(customer.vijaya_gold_qty || 0) > 0 && <span className="inline-block bg-amber-100 px-1 rounded mr-1">VG{customer.vijaya_gold_qty}L</span>}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {customer.delivery_time === 'morning' ? '🌅' : '🌆'} 
                          {customer.delivery_frequency === 'daily' ? ' Daily' : customer.delivery_frequency === 'alternate' ? ' Alt' : ' Weekly'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-medium">₹{getDailyAmount(customer)}</div>
                        <div className="text-xs text-gray-500">/day</div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className={customer.advance_balance > 0 ? 'text-emerald-600 font-medium' : 'text-gray-400'}>
                          ₹{customer.advance_balance || 0}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={customer.status === 'active' ? 'default' : 'secondary'} className={customer.status === 'active' ? 'bg-emerald-600' : ''}>
                          {customer.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => editCustomer(customer)}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => toggleStatus(customer)} title={customer.status === 'active' ? 'Pause' : 'Activate'}>
                          {customer.status === 'active' ? '⏸️' : '▶️'}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setPaymentDialog({ open: true, customer })}><DollarSign className="w-4 h-4 text-emerald-600" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteCustomer(customer.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        </div>
      )}

      {/* Daily Deliveries Tab */}
      {activeTab === 'deliveries' && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-48" />
            <Button onClick={markAllDeliveries} className="bg-emerald-600 hover:bg-emerald-700">
              <CheckCircle className="w-4 h-4 mr-2" />Mark All Deliveries for {selectedDate}
            </Button>
            <span className="text-gray-500">{deliveries.length} deliveries marked</span>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>🐃 Buffalo</TableHead><TableHead>🐄 Cow</TableHead><TableHead>🥣 Curd</TableHead><TableHead className="text-right">Total</TableHead><TableHead>Time</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {deliveries.length === 0 ? <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-500">No deliveries for this date. Click "Mark All Deliveries" to record.</TableCell></TableRow> :
                  deliveries.map(d => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">{d.customer_name}</TableCell>
                      <TableCell>{d.buffalo_qty || 0}L</TableCell>
                      <TableCell>{d.cow_qty || 0}L</TableCell>
                      <TableCell>{d.curd_qty || 0}L</TableCell>
                      <TableCell className="text-right font-medium">₹{d.total_amount || 0}</TableCell>
                      <TableCell>{d.delivery_time === 'morning' ? '🌅' : '🌆'}</TableCell>
                      <TableCell><Badge variant={d.status === 'delivered' ? 'default' : 'secondary'} className={d.status === 'delivered' ? 'bg-emerald-600' : ''}>{d.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Monthly Bills Tab */}
      {activeTab === 'bills' && (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="w-48" />
            <Button onClick={generateBills} className="bg-emerald-600 hover:bg-emerald-700">
              <FileText className="w-4 h-4 mr-2" />Generate Bills for {selectedMonth}
            </Button>
            <div className="ml-auto text-sm text-gray-500">
              Total Due: <span className="font-bold text-red-600">₹{bills.filter(b => b.payment_status !== 'paid').reduce((sum, b) => sum + b.final_amount - (b.amount_paid || 0), 0).toLocaleString()}</span>
            </div>
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead className="text-center">Days</TableHead><TableHead className="text-right">🐃</TableHead><TableHead className="text-right">🐄</TableHead><TableHead className="text-right">🥣</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Final</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {bills.length === 0 ? <TableRow><TableCell colSpan={9} className="text-center py-8 text-gray-500">No bills for this month. Click "Generate Bills" to create.</TableCell></TableRow> :
                  bills.map(bill => (
                    <TableRow key={bill.id} className={bill.payment_status === 'pending' ? 'bg-red-50' : bill.payment_status === 'partial' ? 'bg-yellow-50' : ''}>
                      <TableCell className="font-medium">{bill.customer_name}</TableCell>
                      <TableCell className="text-center">{bill.total_deliveries}</TableCell>
                      <TableCell className="text-right">{bill.buffalo_total || 0}L</TableCell>
                      <TableCell className="text-right">{bill.cow_total || 0}L</TableCell>
                      <TableCell className="text-right">{bill.curd_total || 0}L</TableCell>
                      <TableCell className="text-right">₹{bill.total_amount}</TableCell>
                      <TableCell className="text-right font-bold">₹{bill.final_amount}</TableCell>
                      <TableCell>
                        <Badge variant={bill.payment_status === 'paid' ? 'default' : bill.payment_status === 'partial' ? 'secondary' : 'destructive'} 
                               className={bill.payment_status === 'paid' ? 'bg-emerald-600' : ''}>
                          {bill.payment_status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {bill.payment_status !== 'paid' && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => {
                                const amt = prompt(`Enter payment amount for ${bill.customer_name} (Due: ₹${bill.final_amount - (bill.amount_paid || 0)})`);
                                if (amt) recordPayment(bill.customer_id, amt, 'monthly', bill.month);
                              }} title="Record Payment">
                                <DollarSign className="w-4 h-4" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => sendWhatsAppReminder(customers.find(c => c.id === bill.customer_id), bill)} title="WhatsApp Reminder" className="text-green-600">
                                📱
                              </Button>
                            </>
                          )}
                          <Button size="sm" variant="outline" onClick={() => printInvoice(bill)} title="Print Invoice">
                            🖨️
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
              <CardContent className="p-4">
                <p className="text-blue-100 text-sm">Monthly Revenue (Est.)</p>
                <p className="text-3xl font-bold">₹{(analytics.totalDailyRevenue * 30).toLocaleString()}</p>
                <p className="text-blue-200 text-xs mt-1">Based on {analytics.totalDailyQuantity}L/day</p>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
              <CardContent className="p-4">
                <p className="text-emerald-100 text-sm">Avg. Quantity/Customer</p>
                <p className="text-3xl font-bold">{analytics.avgQuantityPerCustomer}L</p>
                <p className="text-emerald-200 text-xs mt-1">Per day</p>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white">
              <CardContent className="p-4">
                <p className="text-purple-100 text-sm">Total Advance Collected</p>
                <p className="text-3xl font-bold">₹{analytics.totalAdvanceBalance.toLocaleString()}</p>
                <p className="text-purple-200 text-xs mt-1">From all customers</p>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
              <CardContent className="p-4">
                <p className="text-orange-100 text-sm">Pending Collection</p>
                <p className="text-3xl font-bold">₹{(summary.pending_amount || 0).toLocaleString()}</p>
                <p className="text-orange-200 text-xs mt-1">This month</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Milk Type Distribution */}
            <Card>
              <CardHeader><CardTitle>Milk Type Distribution</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">🐃 Buffalo Milk</span>
                    <span className="font-bold">{analytics.buffaloCustomers} customers</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div className="bg-blue-600 h-4 rounded-full" style={{width: `${customers.length > 0 ? (analytics.buffaloCustomers / customers.length * 100) : 0}%`}}></div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">🐄 Cow Milk</span>
                    <span className="font-bold">{analytics.cowCustomers} customers</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div className="bg-emerald-600 h-4 rounded-full" style={{width: `${customers.length > 0 ? (analytics.cowCustomers / customers.length * 100) : 0}%`}}></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Delivery Time Distribution */}
            <Card>
              <CardHeader><CardTitle>Delivery Time Distribution</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">🌅 Morning (7-9 AM)</span>
                    <span className="font-bold">{analytics.morningCustomers} customers</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div className="bg-orange-500 h-4 rounded-full" style={{width: `${customers.length > 0 ? (analytics.morningCustomers / customers.length * 100) : 0}%`}}></div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">🌆 Evening (7-8 PM)</span>
                    <span className="font-bold">{analytics.eveningCustomers} customers</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-4">
                    <div className="bg-purple-500 h-4 rounded-full" style={{width: `${customers.length > 0 ? (analytics.eveningCustomers / customers.length * 100) : 0}%`}}></div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Area-wise Distribution */}
            <Card className="lg:col-span-2">
              <CardHeader><CardTitle>Area-wise Customer Distribution</CardTitle></CardHeader>
              <CardContent>
                {analytics.byArea.length === 0 ? (
                  <p className="text-center text-gray-500 py-4">No area data available. Add areas to customers to see distribution.</p>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {analytics.byArea.map((item, i) => (
                      <div key={item.area} className="p-4 bg-gray-50 rounded-lg">
                        <p className="font-semibold text-gray-800">{item.area}</p>
                        <p className="text-2xl font-bold text-emerald-600">{item.count}</p>
                        <p className="text-sm text-gray-500">{item.quantity}L/day</p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Quick Stats */}
          <Card className="bg-gradient-to-r from-gray-50 to-gray-100">
            <CardHeader><CardTitle>📊 Quick Stats Summary</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="p-4">
                  <p className="text-3xl font-bold text-gray-800">{customers.length}</p>
                  <p className="text-sm text-gray-500">Total Customers</p>
                </div>
                <div className="p-4">
                  <p className="text-3xl font-bold text-blue-600">{analytics.totalDailyQuantity}L</p>
                  <p className="text-sm text-gray-500">Daily Delivery</p>
                </div>
                <div className="p-4">
                  <p className="text-3xl font-bold text-emerald-600">₹{analytics.totalDailyRevenue}</p>
                  <p className="text-sm text-gray-500">Daily Revenue</p>
                </div>
                <div className="p-4">
                  <p className="text-3xl font-bold text-purple-600">₹{(analytics.totalDailyRevenue * 30).toLocaleString()}</p>
                  <p className="text-sm text-gray-500">Monthly Revenue</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Payment Dialog */}
      <Dialog open={paymentDialog.open} onOpenChange={(open) => setPaymentDialog({ open, customer: paymentDialog.customer })}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record Payment - {paymentDialog.customer?.name}</DialogTitle></DialogHeader>
          {paymentDialog.customer && (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">Current Advance Balance</p>
                <p className="text-xl font-bold text-emerald-600">₹{paymentDialog.customer.advance_balance || 0}</p>
              </div>
              <div className="space-y-2">
                <Label>Add Advance Payment</Label>
                <div className="flex gap-2">
                  <Input id="advanceAmount" type="number" placeholder="Enter amount" />
                  <Button onClick={() => {
                    const amt = document.getElementById('advanceAmount').value;
                    if (amt) recordPayment(paymentDialog.customer.id, amt, 'advance');
                  }} className="bg-emerald-600 hover:bg-emerald-700">Add Advance</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ==========================================
// CUSTOMER SHOP COMPONENTS
// ==========================================

const CustomerProtectedRoute = ({ children }) => {
  const { customer, loading } = useCustomerAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-blue-50"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;
  if (!customer) return <Navigate to="/shop/login" replace />;
  return children;
};

// Shop Header
const ShopHeader = () => {
  const { customer, logout, cart } = useCustomerAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="bg-white shadow-sm sticky top-0 z-50">
      {/* Top bar with contact */}
      <div className="bg-blue-600 text-white text-sm py-1">
        <div className="max-w-7xl mx-auto px-4 flex justify-between items-center">
          <span>🥛 Freshness at your doorsteps - Hyderabad</span>
          <div className="flex items-center gap-4">
            <a href="tel:8125995777" className="hover:underline">📞 8125995777</a>
            <a href="https://wa.me/918978152777" target="_blank" rel="noreferrer" className="hover:underline flex items-center gap-1">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              WhatsApp
            </a>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 py-3">
        <div className="flex items-center justify-between">
          <Link to="/shop" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-full flex items-center justify-center">
              <span className="text-white text-xl">🥛</span>
            </div>
            <span className="font-bold text-xl text-gray-800">Freshwala</span>
          </Link>
          
          <nav className="hidden md:flex items-center gap-6">
            <Link to="/shop" className="text-gray-600 hover:text-blue-600">Home</Link>
            <Link to="/shop/products" className="text-gray-600 hover:text-blue-600">Products</Link>
            <Link to="/shop/subscriptions" className="text-gray-600 hover:text-blue-600">Subscriptions</Link>
          </nav>

          <div className="flex items-center gap-4">
            <Link to="/shop/cart" className="relative">
              <ShoppingCart className="w-6 h-6 text-gray-600" />
              {cart.items?.length > 0 && (
                <span className="absolute -top-2 -right-2 w-5 h-5 bg-blue-600 text-white text-xs rounded-full flex items-center justify-center">
                  {cart.items.length}
                </span>
              )}
            </Link>
            
            {customer ? (
              <div className="relative">
                <button onClick={() => setMenuOpen(!menuOpen)} className="flex items-center gap-2 text-gray-600">
                  <User className="w-6 h-6" />
                  <span className="hidden md:inline">{customer.name}</span>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 z-50">
                    <Link to="/shop/orders" className="block px-4 py-2 hover:bg-gray-100" onClick={() => setMenuOpen(false)}>My Orders</Link>
                    <Link to="/shop/account" className="block px-4 py-2 hover:bg-gray-100" onClick={() => setMenuOpen(false)}>My Account</Link>
                    <Link to="/shop/subscriptions" className="block px-4 py-2 hover:bg-gray-100" onClick={() => setMenuOpen(false)}>Subscriptions</Link>
                    <hr className="my-2" />
                    <button onClick={() => { logout(); navigate('/shop'); setMenuOpen(false); }} className="block w-full text-left px-4 py-2 text-red-600 hover:bg-gray-100">Logout</button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/shop/login"><Button size="sm" className="bg-blue-600 hover:bg-blue-700">Login</Button></Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

// Shop Layout
const ShopLayout = ({ children }) => (
  <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
    <ShopHeader />
    <main>{children}</main>
    <footer className="bg-gray-800 text-white py-8 mt-12">
      <div className="max-w-7xl mx-auto px-4 text-center">
        <p className="text-lg font-semibold mb-2">🥛 Freshwala Dairy</p>
        <p className="text-gray-400">Fresh dairy products delivered to your doorstep</p>
        <div className="flex justify-center gap-6 mt-4">
          <a href="tel:8125995777" className="text-blue-400 hover:text-blue-300">📞 8125995777</a>
          <a href="https://wa.me/918978152777" target="_blank" rel="noreferrer" className="text-green-400 hover:text-green-300 flex items-center gap-1">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              WhatsApp
            </a>
          <a href="mailto:info@freshwala.online" className="text-yellow-400 hover:text-yellow-300">✉️ Email</a>
        </div>
        <p className="text-gray-500 text-sm mt-2">Hyderabad | info@freshwala.online</p>
        <div className="mt-4">
          <Link to="/login" className="text-blue-400 hover:underline text-sm">Admin Login</Link>
        </div>
      </div>
    </footer>
  </div>
);

// Shop Home Page
const ShopHomePage = () => {
  const [products, setProducts] = useState([]);
  const { addToCart, customer } = useCustomerAuth();
  const navigate = useNavigate();

  useEffect(() => { fetchProducts(); }, []);
  const fetchProducts = async () => { try { const res = await axios.get(`${SHOP_API}/products`); setProducts(res.data.slice(0, 8)); } catch(e) {} };

  const handleAddToCart = (productId) => {
    if (!customer) { navigate('/shop/login'); return; }
    addToCart(productId);
  };

  return (
    <ShopLayout>
      {/* Hero Section */}
      <section className="relative bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-20">
        <div className="max-w-7xl mx-auto px-4">
          <div className="max-w-2xl">
            <h1 className="text-4xl md:text-5xl font-bold mb-4">Freshness at<br/>Your Doorsteps</h1>
            <p className="text-xl mb-8 text-blue-100">Pure & fresh milk, curd, ghee, and paneer from local farms to your doorstep.</p>
            <div className="flex gap-4">
              <Link to="/shop/products"><Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50">Shop Now</Button></Link>
              <Link to="/shop/subscriptions"><Button size="lg" variant="outline" className="border-white text-white hover:bg-white/20">Subscribe & Save</Button></Link>
            </div>
          </div>
        </div>
        <div className="absolute right-0 top-0 w-1/3 h-full hidden lg:block opacity-20">
          <div className="text-[200px] transform rotate-12 mt-10">🥛</div>
        </div>
      </section>

      {/* Categories */}
      <section className="py-12 max-w-7xl mx-auto px-4">
        <h2 className="text-2xl font-bold text-center mb-8">Our Categories</h2>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {['Milk', 'Curd', 'Ghee', 'Paneer', 'Pickles'].map(cat => (
            <Link key={cat} to={`/shop/products?category=${cat}`} className="bg-white rounded-xl p-6 text-center shadow-sm hover:shadow-md transition-shadow">
              <div className="text-4xl mb-2">{cat === 'Milk' ? '🥛' : cat === 'Curd' ? '🥣' : cat === 'Ghee' ? '🧈' : cat === 'Paneer' ? '🧀' : '🥒'}</div>
              <p className="font-medium text-gray-800">{cat}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-12 bg-white">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-2xl font-bold text-center mb-8">Featured Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map(product => (
              <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="h-40 bg-gray-100">
                  <img src={product.image_url || defaultImages[product.category] || defaultImages.default} alt={product.name} className="w-full h-full object-cover" />
                </div>
                <CardContent className="p-4">
                  <Badge variant="outline" className="mb-2">{product.category}</Badge>
                  <h3 className="font-semibold text-lg">{product.name}</h3>
                  <p className="text-2xl font-bold text-blue-600 mt-2">₹{product.price}<span className="text-sm text-gray-500 font-normal">/{product.unit}</span></p>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => handleAddToCart(product.id)}>
                    <ShoppingCart className="w-4 h-4 mr-2" /> Add to Cart
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
          <div className="text-center mt-8">
            <Link to="/shop/products"><Button variant="outline" size="lg">View All Products</Button></Link>
          </div>
        </div>
      </section>

      {/* Subscription Banner */}
      <section className="py-12 bg-gradient-to-r from-cyan-500 to-blue-600 text-white">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">🥛 Daily Milk Subscription</h2>
          <p className="text-xl mb-6 text-blue-100">Never run out of milk! Subscribe for daily delivery and save up to 10%</p>
          <Link to="/shop/subscriptions"><Button size="lg" className="bg-white text-blue-600 hover:bg-blue-50">Start Subscription</Button></Link>
        </div>
      </section>
    </ShopLayout>
  );
};

// Shop Products Page
const ShopProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const { addToCart, customer } = useCustomerAuth();
  const navigate = useNavigate();

  useEffect(() => { fetchProducts(); }, [category]);
  const fetchProducts = async () => {
    try {
      const url = category === 'all' ? `${SHOP_API}/products` : `${SHOP_API}/products?category=${category}`;
      const res = await axios.get(url);
      setProducts(res.data);
    } catch(e) { toast.error('Failed to load products'); }
    finally { setLoading(false); }
  };

  const handleAddToCart = (productId) => {
    if (!customer) { navigate('/shop/login'); return; }
    addToCart(productId);
  };

  return (
    <ShopLayout>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-4 md:mb-0">Our Products</h1>
          <div className="flex gap-2 flex-wrap">
            {['all', 'Milk', 'Curd', 'Ghee', 'Paneer', 'Pickles'].map(cat => (
              <Button key={cat} variant={category === cat ? 'default' : 'outline'} size="sm" className={category === cat ? 'bg-blue-600' : ''} onClick={() => setCategory(cat)}>
                {cat === 'all' ? 'All' : cat}
              </Button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 text-gray-500">No products available</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map(product => (
              <Card key={product.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                <div className="h-48 bg-gray-100">
                  <img src={product.image_url || defaultImages[product.category] || defaultImages.default} alt={product.name} className="w-full h-full object-cover" />
                </div>
                <CardContent className="p-4">
                  <Badge variant="outline" className="mb-2">{product.category}</Badge>
                  <h3 className="font-semibold text-lg">{product.name}</h3>
                  {product.description && <p className="text-sm text-gray-500 mt-1">{product.description}</p>}
                  <p className="text-2xl font-bold text-blue-600 mt-2">₹{product.price}<span className="text-sm text-gray-500 font-normal">/{product.unit}</span></p>
                  <p className="text-sm text-green-600 mt-1">In Stock: {product.stock_quantity} {product.unit}</p>
                </CardContent>
                <CardFooter className="p-4 pt-0">
                  <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={() => handleAddToCart(product.id)}>
                    <ShoppingCart className="w-4 h-4 mr-2" /> Add to Cart
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>
    </ShopLayout>
  );
};

// Shop Login Page
const ShopLoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login, register, customer } = useCustomerAuth();
  const navigate = useNavigate();

  useEffect(() => { if (customer) navigate('/shop'); }, [customer, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isRegister) { await register(name, email, password, phone); toast.success('Welcome to Freshwala!'); }
      else { await login(email, password); toast.success('Welcome back!'); }
      navigate('/shop');
    } catch (error) { toast.error(error.response?.data?.detail || 'Authentication failed'); }
    finally { setLoading(false); }
  };

  return (
    <ShopLayout>
      <div className="min-h-[80vh] flex items-center justify-center py-12 px-4">
        <Card className="w-full max-w-md shadow-xl">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-full flex items-center justify-center mb-4">
              <span className="text-3xl">🥛</span>
            </div>
            <CardTitle className="text-2xl text-gray-800">{isRegister ? 'Create Account' : 'Welcome Back'}</CardTitle>
            <CardDescription>{isRegister ? 'Join Freshwala for fresh dairy delivery' : 'Login to your account'}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {isRegister && (
                <>
                  <div className="space-y-2"><Label>Full Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required /></div>
                  <div className="space-y-2"><Label>Phone Number</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" required /></div>
                </>
              )}
              <div className="space-y-2"><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" required /></div>
              <div className="space-y-2">
                <Label>Password</Label>
                <div className="relative">
                  <Input 
                    type={showPassword ? "text" : "password"} 
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    placeholder="••••••••" 
                    required 
                  />
                  <button 
                    type="button" 
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full bg-blue-600 hover:bg-blue-700" disabled={loading}>
                {loading ? 'Please wait...' : (isRegister ? 'Create Account' : 'Login')}
              </Button>
            </form>
            <div className="mt-4 text-center">
              <button type="button" className="text-blue-600 hover:underline text-sm" onClick={() => setIsRegister(!isRegister)}>
                {isRegister ? 'Already have an account? Login' : "Don't have an account? Register"}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </ShopLayout>
  );
};

// Shop Cart Page
const ShopCartPage = () => {
  const { cart, updateCartItem, clearCart, customer } = useCustomerAuth();
  const navigate = useNavigate();

  if (!customer) return <Navigate to="/shop/login" />;

  const subtotal = cart.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0;
  const deliveryCharge = 15; // Fixed ₹15 delivery within 2-3 km
  const total = subtotal + deliveryCharge;
  const minOrder = 100;

  return (
    <ShopLayout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Shopping Cart</h1>
        
        {cart.items?.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">Your cart is empty</p>
              <Link to="/shop/products"><Button className="bg-blue-600">Browse Products</Button></Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-4">
              {cart.items.map(item => (
                <Card key={item.product_id}>
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-20 h-20 bg-gray-100 rounded-lg overflow-hidden">
                      <img src={item.image_url || defaultImages.default} alt={item.product_name} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold">{item.product_name}</h3>
                      <p className="text-blue-600 font-bold">₹{item.price}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => updateCartItem(item.product_id, item.quantity - 1)}><Minus className="w-4 h-4" /></Button>
                      <span className="w-8 text-center">{item.quantity}</span>
                      <Button variant="outline" size="sm" onClick={() => updateCartItem(item.product_id, item.quantity + 1)}><Plus className="w-4 h-4" /></Button>
                    </div>
                    <p className="font-bold w-20 text-right">₹{(item.price * item.quantity).toFixed(2)}</p>
                  </CardContent>
                </Card>
              ))}
              <Button variant="outline" onClick={clearCart} className="text-red-600"><Trash2 className="w-4 h-4 mr-2" /> Clear Cart</Button>
            </div>
            
            <div>
              <Card>
                <CardHeader><CardTitle>Order Summary</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span>Delivery (2-3 km)</span><span>₹{deliveryCharge}</span></div>
                  <hr />
                  <div className="flex justify-between text-lg font-bold"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
                  {subtotal < minOrder && <p className="text-sm text-red-500 mt-2">Minimum order amount is ₹{minOrder}</p>}
                </CardContent>
                <CardFooter>
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700" 
                    onClick={() => navigate('/shop/checkout')}
                    disabled={subtotal < minOrder}
                  >
                    Proceed to Checkout <ChevronRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardFooter>
              </Card>
            </div>
          </div>
        )}
      </div>
    </ShopLayout>
  );
};

// Shop Checkout Page
const ShopCheckoutPage = () => {
  const { cart, customer, getAuthHeaders, fetchCart } = useCustomerAuth();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [loading, setLoading] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState({ label: 'Home', full_name: '', phone: '', address_line1: '', address_line2: '', city: '', state: '', pincode: '', is_default: true });
  const navigate = useNavigate();

  useEffect(() => { fetchAddresses(); }, []);

  const fetchAddresses = async () => {
    try {
      const res = await axios.get(`${SHOP_API}/addresses`, getAuthHeaders());
      setAddresses(res.data);
      const defaultAddr = res.data.find(a => a.is_default);
      if (defaultAddr) setSelectedAddress(defaultAddr.id);
    } catch(e) {}
  };

  const addAddress = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${SHOP_API}/addresses`, addressForm, getAuthHeaders());
      toast.success('Address added!');
      setShowAddressForm(false);
      fetchAddresses();
    } catch(e) { toast.error('Failed to add address'); }
  };

  const placeOrder = async () => {
    if (!selectedAddress) { toast.error('Please select a delivery address'); return; }
    setLoading(true);
    try {
      const res = await axios.post(`${SHOP_API}/orders/create`, {
        address_id: selectedAddress,
        payment_method: paymentMethod
      }, getAuthHeaders());

      if (paymentMethod === 'razorpay' && res.data.razorpay_key) {
        // Load Razorpay
        const options = {
          key: res.data.razorpay_key,
          amount: res.data.order.total_amount * 100,
          currency: 'INR',
          name: 'Freshwala Dairy',
          description: `Order #${res.data.order.order_number}`,
          order_id: res.data.order.razorpay_order_id,
          handler: async (response) => {
            try {
              await axios.post(`${SHOP_API}/orders/verify-payment`, null, {
                ...getAuthHeaders(),
                params: {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature
                }
              });
              toast.success('Payment successful!');
              fetchCart();
              navigate('/shop/orders');
            } catch(e) { toast.error('Payment verification failed'); }
          },
          prefill: { name: customer.name, email: customer.email, contact: customer.phone },
          theme: { color: '#2563eb' }
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        toast.success('Order placed successfully!');
        fetchCart();
        navigate('/shop/orders');
      }
    } catch(e) { toast.error(e.response?.data?.detail || 'Failed to place order'); }
    finally { setLoading(false); }
  };

  const subtotal = cart.items?.reduce((sum, item) => sum + (item.price * item.quantity), 0) || 0;
  const deliveryCharge = 15; // Fixed ₹15 delivery within 2-3 km
  const total = subtotal + deliveryCharge;
  const minOrder = 100;

  if (!customer) return <Navigate to="/shop/login" />;
  if (cart.items?.length === 0) return <Navigate to="/shop/cart" />;

  return (
    <ShopLayout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">Checkout</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* Delivery Address */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="w-5 h-5" /> Delivery Address</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {addresses.length === 0 ? (
                  <p className="text-gray-500">No saved addresses. Add one below.</p>
                ) : (
                  <RadioGroup value={selectedAddress} onValueChange={setSelectedAddress}>
                    {addresses.map(addr => (
                      <div key={addr.id} className="flex items-start gap-3 p-3 border rounded-lg">
                        <RadioGroupItem value={addr.id} id={addr.id} />
                        <label htmlFor={addr.id} className="flex-1 cursor-pointer">
                          <p className="font-medium">{addr.label} - {addr.full_name}</p>
                          <p className="text-sm text-gray-600">{addr.address_line1}, {addr.city}, {addr.state} - {addr.pincode}</p>
                          <p className="text-sm text-gray-500">📞 {addr.phone}</p>
                        </label>
                      </div>
                    ))}
                  </RadioGroup>
                )}
                
                {showAddressForm ? (
                  <form onSubmit={addAddress} className="space-y-3 p-4 border rounded-lg">
                    <div className="grid grid-cols-2 gap-3">
                      <Input placeholder="Full Name" value={addressForm.full_name} onChange={e => setAddressForm({...addressForm, full_name: e.target.value})} required />
                      <Input placeholder="Phone" value={addressForm.phone} onChange={e => setAddressForm({...addressForm, phone: e.target.value})} required />
                    </div>
                    <Input placeholder="Address Line 1" value={addressForm.address_line1} onChange={e => setAddressForm({...addressForm, address_line1: e.target.value})} required />
                    <Input placeholder="Address Line 2 (optional)" value={addressForm.address_line2} onChange={e => setAddressForm({...addressForm, address_line2: e.target.value})} />
                    <div className="grid grid-cols-3 gap-3">
                      <Input placeholder="City" value={addressForm.city} onChange={e => setAddressForm({...addressForm, city: e.target.value})} required />
                      <Input placeholder="State" value={addressForm.state} onChange={e => setAddressForm({...addressForm, state: e.target.value})} required />
                      <Input placeholder="Pincode" value={addressForm.pincode} onChange={e => setAddressForm({...addressForm, pincode: e.target.value})} required />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" className="bg-blue-600">Save Address</Button>
                      <Button type="button" variant="outline" onClick={() => setShowAddressForm(false)}>Cancel</Button>
                    </div>
                  </form>
                ) : (
                  <Button variant="outline" onClick={() => setShowAddressForm(true)}><Plus className="w-4 h-4 mr-2" /> Add New Address</Button>
                )}
              </CardContent>
            </Card>

            {/* Payment Method */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><CreditCard className="w-5 h-5" /> Payment Method</CardTitle></CardHeader>
              <CardContent>
                <RadioGroup value={paymentMethod} onValueChange={setPaymentMethod}>
                  <div className="flex items-center gap-3 p-3 border rounded-lg">
                    <RadioGroupItem value="cod" id="cod" />
                    <label htmlFor="cod" className="flex-1 cursor-pointer">
                      <p className="font-medium">Cash on Delivery</p>
                      <p className="text-sm text-gray-500">Pay when you receive your order</p>
                    </label>
                  </div>
                  <div className="flex items-center gap-3 p-3 border rounded-lg mt-2">
                    <RadioGroupItem value="razorpay" id="razorpay" />
                    <label htmlFor="razorpay" className="flex-1 cursor-pointer">
                      <p className="font-medium">Pay Online (Razorpay)</p>
                      <p className="text-sm text-gray-500">UPI, Cards, Net Banking, Wallets</p>
                    </label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>
          </div>

          {/* Order Summary */}
          <div>
            <Card className="sticky top-24">
              <CardHeader><CardTitle>Order Summary</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {cart.items?.map(item => (
                  <div key={item.product_id} className="flex justify-between text-sm">
                    <span>{item.product_name} x {item.quantity}</span>
                    <span>₹{(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
                <hr />
                <div className="flex justify-between"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>₹{deliveryCharge}</span>
                </div>
                <p className="text-xs text-gray-500">Local (2-3km): ₹15 | Out of city: Weight-based</p>
                <hr />
                <div className="flex justify-between text-lg font-bold"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
                {subtotal < minOrder && <p className="text-sm text-red-500">Minimum order: ₹{minOrder}</p>}
              </CardContent>
              <CardFooter>
                <Button className="w-full bg-blue-600 hover:bg-blue-700" onClick={placeOrder} disabled={loading || !selectedAddress || subtotal < minOrder}>
                  {loading ? 'Processing...' : `Place Order - ₹${total.toFixed(2)}`}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
      {/* Razorpay Script */}
      <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
    </ShopLayout>
  );
};

// Shop Orders Page
const ShopOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { getAuthHeaders, customer } = useCustomerAuth();

  useEffect(() => { fetchOrders(); }, []);
  const fetchOrders = async () => {
    try { const res = await axios.get(`${SHOP_API}/orders`, getAuthHeaders()); setOrders(res.data); }
    catch(e) { toast.error('Failed to load orders'); }
    finally { setLoading(false); }
  };

  if (!customer) return <Navigate to="/shop/login" />;

  const statusColors = {
    placed: 'bg-yellow-100 text-yellow-800',
    confirmed: 'bg-blue-100 text-blue-800',
    preparing: 'bg-purple-100 text-purple-800',
    out_for_delivery: 'bg-orange-100 text-orange-800',
    delivered: 'bg-green-100 text-green-800',
    cancelled: 'bg-red-100 text-red-800'
  };

  return (
    <ShopLayout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">My Orders</h1>
        
        {loading ? (
          <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>
        ) : orders.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No orders yet</p>
              <Link to="/shop/products"><Button className="bg-blue-600">Start Shopping</Button></Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map(order => (
              <Card key={order.id}>
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between mb-4">
                    <div>
                      <p className="font-mono text-sm text-gray-500">Order #{order.order_number}</p>
                      <p className="text-sm text-gray-500">{new Date(order.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="flex items-center gap-2 mt-2 md:mt-0">
                      <Badge className={statusColors[order.order_status]}>{order.order_status.replace('_', ' ')}</Badge>
                      <Badge variant="outline">{order.payment_method === 'cod' ? 'COD' : 'Paid'}</Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {order.items?.map((item, i) => (
                      <span key={i} className="text-sm bg-gray-100 px-2 py-1 rounded">{item.product_name} x {item.quantity}</span>
                    ))}
                  </div>
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-gray-500">📍 {order.address?.city}</p>
                    <p className="text-xl font-bold text-blue-600">₹{order.total_amount}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </ShopLayout>
  );
};

// Shop Subscriptions Page
const ShopSubscriptionsPage = () => {
  const { customer, getAuthHeaders } = useCustomerAuth();
  const navigate = useNavigate();
  const [showForm, setShowForm] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Subscription form state
  const [subForm, setSubForm] = useState({
    milkType: 'buffalo',
    quantity: '1',
    frequency: 'daily',
    customDays: [],
    deliveryTime: 'morning',
    addressId: '',
    startDate: '',
    paymentMethod: 'cod'
  });

  const milkPricePerLiter = 100; // ₹100 per liter for both types
  const quantities = ['0.5', '1', '1.5', '2', '2.5', '3', '4', '5'];
  const frequencies = [
    { value: 'daily', label: 'Daily', description: 'Every day' },
    { value: 'alternate', label: 'Alternate Days', description: 'Mon, Wed, Fri, Sun' },
    { value: 'weekly', label: 'Weekly', description: 'Once a week' },
    { value: 'custom', label: 'Custom Days', description: 'Choose specific days' }
  ];
  const deliveryTimeSlots = [
    { value: 'morning', label: 'Morning', time: '7:00 AM - 9:00 AM', icon: '🌅' },
    { value: 'evening', label: 'Evening', time: '7:00 PM - 8:00 PM', icon: '🌆' }
  ];
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  useEffect(() => {
    if (customer) {
      fetchAddresses();
      fetchSubscriptions();
    }
  }, [customer]);

  const fetchAddresses = async () => {
    try {
      const res = await axios.get(`${SHOP_API}/addresses`, getAuthHeaders());
      setAddresses(res.data);
      if (res.data.length > 0) {
        const defaultAddr = res.data.find(a => a.is_default) || res.data[0];
        setSubForm(prev => ({ ...prev, addressId: defaultAddr.id }));
      }
    } catch(e) {}
  };

  const fetchSubscriptions = async () => {
    try {
      const res = await axios.get(`${SHOP_API}/subscriptions`, getAuthHeaders());
      setSubscriptions(res.data);
    } catch(e) {}
  };

  const toggleDay = (day) => {
    setSubForm(prev => ({
      ...prev,
      customDays: prev.customDays.includes(day) 
        ? prev.customDays.filter(d => d !== day)
        : [...prev.customDays, day]
    }));
  };

  const calculatePrice = () => {
    const qty = parseFloat(subForm.quantity);
    const pricePerDelivery = qty * milkPricePerLiter;
    
    let deliveriesPerMonth = 30;
    if (subForm.frequency === 'alternate') deliveriesPerMonth = 15;
    else if (subForm.frequency === 'weekly') deliveriesPerMonth = 4;
    else if (subForm.frequency === 'custom') deliveriesPerMonth = subForm.customDays.length * 4;
    
    return {
      perDelivery: pricePerDelivery,
      monthly: pricePerDelivery * deliveriesPerMonth,
      deliveriesPerMonth
    };
  };

  const handleSubscribe = async () => {
    if (!customer) { navigate('/shop/login'); return; }
    if (!subForm.addressId) { toast.error('Please select a delivery address'); return; }
    if (!subForm.startDate) { toast.error('Please select a start date'); return; }
    if (subForm.frequency === 'custom' && subForm.customDays.length === 0) {
      toast.error('Please select at least one delivery day'); return;
    }

    setLoading(true);
    try {
      // Find product ID for selected milk type
      const productsRes = await axios.get(`${SHOP_API}/products`);
      const milkProduct = productsRes.data.find(p => 
        p.name.toLowerCase().includes(subForm.milkType) && p.category === 'Milk'
      );
      
      if (!milkProduct) { toast.error('Product not found'); return; }

      await axios.post(`${SHOP_API}/subscriptions`, {
        product_id: milkProduct.id,
        quantity: parseFloat(subForm.quantity),
        frequency: subForm.frequency === 'custom' ? `custom:${subForm.customDays.join(',')}` : subForm.frequency,
        delivery_time: subForm.deliveryTime,
        address_id: subForm.addressId,
        start_date: subForm.startDate,
        payment_method: subForm.paymentMethod
      }, getAuthHeaders());

      toast.success('Subscription created successfully! 🎉');
      setShowForm(false);
      fetchSubscriptions();
    } catch(e) {
      toast.error(e.response?.data?.detail || 'Failed to create subscription');
    } finally {
      setLoading(false);
    }
  };

  const price = calculatePrice();
  
  return (
    <ShopLayout>
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">🥛 Freshwala Milk Subscriptions</h1>
          <p className="text-gray-600">Fresh Buffalo & Cow Milk delivered to your doorstep</p>
          <p className="text-blue-600 font-medium mt-2">📞 Call: 8125995777 | 💬 WhatsApp: <a href="https://wa.me/918978152777" target="_blank" className="underline">8978152777</a></p>
        </div>

        {/* Create Subscription Button */}
        {customer && !showForm && (
          <div className="text-center mb-8">
            <Button size="lg" className="bg-blue-600 hover:bg-blue-700" onClick={() => setShowForm(true)}>
              <Plus className="w-5 h-5 mr-2" /> Create Custom Subscription
            </Button>
          </div>
        )}

        {/* Subscription Form */}
        {showForm && customer && (
          <Card className="mb-8 border-2 border-blue-200">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-cyan-50">
              <CardTitle className="flex items-center gap-2">
                <Package className="w-5 h-5" /> Create Your Milk Subscription
              </CardTitle>
              <CardDescription>Customize your daily milk delivery</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {/* Milk Type */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">1. Select Milk Type</Label>
                <div className="grid grid-cols-2 gap-4">
                  <div 
                    className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${subForm.milkType === 'buffalo' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
                    onClick={() => setSubForm({...subForm, milkType: 'buffalo'})}
                  >
                    <div className="text-3xl mb-2">🐃</div>
                    <h3 className="font-semibold">Buffalo Milk</h3>
                    <p className="text-blue-600 font-bold">₹100/Liter</p>
                  </div>
                  <div 
                    className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${subForm.milkType === 'cow' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
                    onClick={() => setSubForm({...subForm, milkType: 'cow'})}
                  >
                    <div className="text-3xl mb-2">🐄</div>
                    <h3 className="font-semibold">Cow Milk</h3>
                    <p className="text-blue-600 font-bold">₹100/Liter</p>
                  </div>
                </div>
              </div>

              {/* Quantity */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">2. Select Quantity (per delivery)</Label>
                <div className="flex flex-wrap gap-2">
                  {quantities.map(qty => (
                    <Button
                      key={qty}
                      type="button"
                      variant={subForm.quantity === qty ? 'default' : 'outline'}
                      className={subForm.quantity === qty ? 'bg-blue-600' : ''}
                      onClick={() => setSubForm({...subForm, quantity: qty})}
                    >
                      {qty}L
                    </Button>
                  ))}
                </div>
                <p className="text-sm text-gray-500">Price: ₹{parseFloat(subForm.quantity) * milkPricePerLiter} per delivery</p>
              </div>

              {/* Frequency */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">3. Delivery Frequency</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {frequencies.map(freq => (
                    <div
                      key={freq.value}
                      className={`p-3 border-2 rounded-lg cursor-pointer text-center transition-all ${subForm.frequency === freq.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
                      onClick={() => setSubForm({...subForm, frequency: freq.value})}
                    >
                      <p className="font-semibold">{freq.label}</p>
                      <p className="text-xs text-gray-500">{freq.description}</p>
                    </div>
                  ))}
                </div>
                
                {/* Custom Days Selection */}
                {subForm.frequency === 'custom' && (
                  <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                    <p className="text-sm font-medium mb-2">Select delivery days:</p>
                    <div className="flex flex-wrap gap-2">
                      {weekDays.map(day => (
                        <Button
                          key={day}
                          type="button"
                          size="sm"
                          variant={subForm.customDays.includes(day) ? 'default' : 'outline'}
                          className={subForm.customDays.includes(day) ? 'bg-blue-600' : ''}
                          onClick={() => toggleDay(day)}
                        >
                          {day}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Start Date */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">4. Delivery Time Slot</Label>
                <div className="grid grid-cols-2 gap-4">
                  {deliveryTimeSlots.map(slot => (
                    <div
                      key={slot.value}
                      className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${subForm.deliveryTime === slot.value ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'}`}
                      onClick={() => setSubForm({...subForm, deliveryTime: slot.value})}
                    >
                      <div className="text-2xl mb-1">{slot.icon}</div>
                      <h3 className="font-semibold">{slot.label}</h3>
                      <p className="text-sm text-blue-600 font-medium">{slot.time}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Start Date */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">5. Start Date</Label>
                <Input 
                  type="date" 
                  value={subForm.startDate} 
                  onChange={(e) => setSubForm({...subForm, startDate: e.target.value})}
                  min={new Date().toISOString().split('T')[0]}
                  className="max-w-xs"
                />
              </div>

              {/* Delivery Address */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">6. Delivery Address</Label>
                {addresses.length === 0 ? (
                  <div className="p-4 bg-yellow-50 rounded-lg">
                    <p className="text-yellow-800">No saved addresses. Please add an address first.</p>
                    <Button variant="link" className="p-0 text-blue-600" onClick={() => navigate('/shop/account')}>
                      Add Address →
                    </Button>
                  </div>
                ) : (
                  <Select value={subForm.addressId} onValueChange={(v) => setSubForm({...subForm, addressId: v})}>
                    <SelectTrigger><SelectValue placeholder="Select address" /></SelectTrigger>
                    <SelectContent>
                      {addresses.map(addr => (
                        <SelectItem key={addr.id} value={addr.id}>
                          {addr.label} - {addr.address_line1}, {addr.city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {/* Payment Method */}
              <div className="space-y-2">
                <Label className="text-base font-semibold">7. Payment Method</Label>
                <div className="flex gap-4">
                  <div
                    className={`p-3 border-2 rounded-lg cursor-pointer flex-1 ${subForm.paymentMethod === 'cod' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
                    onClick={() => setSubForm({...subForm, paymentMethod: 'cod'})}
                  >
                    <p className="font-medium">💵 Cash on Delivery</p>
                    <p className="text-xs text-gray-500">Pay monthly to delivery person</p>
                  </div>
                  <div
                    className={`p-3 border-2 rounded-lg cursor-pointer flex-1 ${subForm.paymentMethod === 'razorpay' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
                    onClick={() => setSubForm({...subForm, paymentMethod: 'razorpay'})}
                  >
                    <p className="font-medium">💳 Pay Online</p>
                    <p className="text-xs text-gray-500">Monthly auto-debit</p>
                  </div>
                </div>
              </div>

              {/* Price Summary */}
              <div className="p-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg">
                <h3 className="font-semibold mb-2">📋 Subscription Summary</h3>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <span>Milk Type:</span>
                  <span className="font-medium capitalize">{subForm.milkType} Milk</span>
                  <span>Quantity:</span>
                  <span className="font-medium">{subForm.quantity} Liters</span>
                  <span>Frequency:</span>
                  <span className="font-medium capitalize">{subForm.frequency === 'custom' ? `Custom (${subForm.customDays.length} days/week)` : subForm.frequency}</span>
                  <span>Delivery Time:</span>
                  <span className="font-medium">{subForm.deliveryTime === 'morning' ? '🌅 7:00 AM - 9:00 AM' : '🌆 7:00 PM - 8:00 PM'}</span>
                  <span>Per Delivery:</span>
                  <span className="font-medium">₹{price.perDelivery}</span>
                  <span className="text-base font-semibold">Est. Monthly:</span>
                  <span className="text-base font-bold text-blue-600">₹{price.monthly}</span>
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex gap-3">
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={handleSubscribe} disabled={loading}>
                {loading ? 'Creating...' : 'Start Subscription'} 🚀
              </Button>
            </CardFooter>
          </Card>
        )}

        {/* My Active Subscriptions */}
        {customer && subscriptions.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold text-gray-700 mb-4">My Subscriptions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {subscriptions.map(sub => (
                <Card key={sub.id} className={sub.status === 'active' ? 'border-green-200' : 'border-gray-200'}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold">{sub.product_name}</h3>
                        <p className="text-sm text-gray-600">{sub.quantity}L - {sub.frequency}</p>
                        <p className="text-sm text-gray-500">₹{sub.price_per_unit * sub.quantity}/delivery</p>
                      </div>
                      <Badge className={sub.status === 'active' ? 'bg-green-500' : sub.status === 'paused' ? 'bg-yellow-500' : 'bg-gray-500'}>
                        {sub.status}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Price List */}
        <Card className="mb-8">
          <CardHeader className="bg-gray-50">
            <CardTitle>📋 Freshwala Price List</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-0">
              {[
                { name: 'Buffalo Milk', price: '₹100/L', icon: '🐃' },
                { name: 'Cow Milk', price: '₹100/L', icon: '🐄' },
                { name: 'Pot Curd', price: '₹120/Kg', icon: '🥣' },
                { name: 'Buffalo Ghee', price: '₹800/Kg', icon: '🧈' },
                { name: 'Cow Ghee', price: '₹900/Kg', icon: '✨' },
                { name: 'Fresh Paneer', price: '₹480/Kg', icon: '🧀' },
                { name: 'Junnu Box', price: '₹40/100g', icon: '🍮' },
                { name: 'Malai', price: '₹400/Kg', icon: '🥛' },
                { name: 'Butter (Maska)', price: '₹550/Kg', icon: '🧈' },
                { name: 'Cova (Khoya)', price: '₹300/Kg', icon: '🥧' },
                { name: 'Kalakand', price: '₹120/250g', icon: '🍬' },
              ].map((item, i) => (
                <div key={i} className="p-4 border-b border-r flex items-center gap-3">
                  <span className="text-2xl">{item.icon}</span>
                  <div>
                    <p className="font-medium text-sm">{item.name}</p>
                    <p className="text-blue-600 font-bold">{item.price}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {!customer && (
          <Card className="text-center py-8 bg-gradient-to-r from-blue-50 to-cyan-50">
            <CardContent>
              <p className="text-gray-600 mb-4">Login to create your custom milk subscription</p>
              <Link to="/shop/login"><Button className="bg-blue-600 hover:bg-blue-700">Login / Register</Button></Link>
            </CardContent>
          </Card>
        )}
        
        {/* Contact for subscription */}
        <div className="text-center mt-8 p-6 bg-gray-50 rounded-lg">
          <p className="text-gray-600 mb-2">For subscription inquiries, contact us:</p>
          <div className="flex justify-center gap-6 mt-2">
            <a href="tel:8125995777" className="text-xl font-bold text-blue-600 hover:underline">📞 8125995777</a>
            <a href="https://wa.me/918978152777" target="_blank" rel="noreferrer" className="text-xl font-bold text-green-600 hover:underline">💬 WhatsApp</a>
          </div>
        </div>
      </div>
    </ShopLayout>
  );
};

// Shop Account Page
const ShopAccountPage = () => {
  const { customer, getAuthHeaders } = useCustomerAuth();
  const [addresses, setAddresses] = useState([]);

  useEffect(() => { fetchAddresses(); }, []);
  const fetchAddresses = async () => {
    try { const res = await axios.get(`${SHOP_API}/addresses`, getAuthHeaders()); setAddresses(res.data); } catch(e) {}
  };
  const deleteAddress = async (id) => {
    try { await axios.delete(`${SHOP_API}/addresses/${id}`, getAuthHeaders()); toast.success('Deleted'); fetchAddresses(); } catch(e) { toast.error('Failed'); }
  };

  if (!customer) return <Navigate to="/shop/login" />;

  return (
    <ShopLayout>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-8">My Account</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3"><User className="w-5 h-5 text-gray-400" /><span>{customer.name}</span></div>
              <div className="flex items-center gap-3"><Mail className="w-5 h-5 text-gray-400" /><span>{customer.email}</span></div>
              <div className="flex items-center gap-3"><Phone className="w-5 h-5 text-gray-400" /><span>{customer.phone}</span></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Saved Addresses</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {addresses.length === 0 ? (
                <p className="text-gray-500">No saved addresses</p>
              ) : (
                addresses.map(addr => (
                  <div key={addr.id} className="p-3 border rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium">{addr.label} {addr.is_default && <Badge className="ml-2">Default</Badge>}</p>
                        <p className="text-sm text-gray-600">{addr.address_line1}, {addr.city} - {addr.pincode}</p>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => deleteAddress(addr.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ShopLayout>
  );
};

// ==========================================
// MAIN APP
// ==========================================

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CustomerAuthProvider>
          <Routes>
            {/* Admin Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<ProtectedRoute><Layout><DashboardPage /></Layout></ProtectedRoute>} />
            <Route path="/products" element={<ProtectedRoute><Layout><ProductsPage /></Layout></ProtectedRoute>} />
            <Route path="/suppliers" element={<ProtectedRoute><Layout><SuppliersPage /></Layout></ProtectedRoute>} />
            <Route path="/purchases" element={<ProtectedRoute><Layout><PurchasesPage /></Layout></ProtectedRoute>} />
            <Route path="/sales" element={<ProtectedRoute><Layout><SalesPage /></Layout></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><Layout><ReportsPage /></Layout></ProtectedRoute>} />
            <Route path="/alerts" element={<ProtectedRoute><Layout><AlertsPage /></Layout></ProtectedRoute>} />
            <Route path="/customer-orders" element={<ProtectedRoute><Layout><CustomerOrdersPage /></Layout></ProtectedRoute>} />
            <Route path="/subscriptions-manage" element={<ProtectedRoute><Layout><SubscriptionManagePage /></Layout></ProtectedRoute>} />
            
            {/* Customer Shop Routes */}
            <Route path="/shop" element={<ShopHomePage />} />
            <Route path="/shop/login" element={<ShopLoginPage />} />
            <Route path="/shop/products" element={<ShopProductsPage />} />
            <Route path="/shop/cart" element={<ShopCartPage />} />
            <Route path="/shop/checkout" element={<ShopCheckoutPage />} />
            <Route path="/shop/orders" element={<ShopOrdersPage />} />
            <Route path="/shop/subscriptions" element={<ShopSubscriptionsPage />} />
            <Route path="/shop/account" element={<ShopAccountPage />} />
            
            {/* Default redirect */}
            <Route path="/" element={<Navigate to="/shop" replace />} />
          </Routes>
          <Toaster position="top-right" richColors />
        </CustomerAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
