"""
Freshwala Inventory Management System - Backend API Tests
Tests for: Products, Suppliers, Purchases, Sales, Reports, Alerts, Customer Orders, Shop APIs
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
ADMIN_EMAIL = "admin@freshwala.com"
ADMIN_PASSWORD = "admin123"
CUSTOMER_EMAIL = "demo@freshwala.com"
CUSTOMER_PASSWORD = "demo123"

class TestHealthCheck:
    """Basic health check tests"""
    
    def test_api_root(self):
        """Test API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ API root accessible: {data['message']}")
    
    def test_shop_api_root(self):
        """Test Shop API root endpoint"""
        response = requests.get(f"{BASE_URL}/api/shop/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        print(f"✓ Shop API root accessible: {data['message']}")


class TestAdminAuth:
    """Admin authentication tests"""
    
    def test_admin_login_success(self):
        """Test admin login with valid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert "user" in data
        assert data["user"]["email"] == ADMIN_EMAIL
        print(f"✓ Admin login successful for {ADMIN_EMAIL}")
        return data["access_token"]
    
    def test_admin_login_invalid_credentials(self):
        """Test admin login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "wrong@email.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✓ Invalid credentials correctly rejected")
    
    def test_admin_me_endpoint(self):
        """Test /auth/me endpoint with valid token"""
        # First login
        login_response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = login_response.json()["access_token"]
        
        # Then get user info
        response = requests.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == ADMIN_EMAIL
        print(f"✓ Admin /me endpoint working: {data['name']}")


class TestProducts:
    """Products CRUD tests"""
    
    @pytest.fixture
    def auth_headers(self):
        """Get auth headers for admin"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_products(self, auth_headers):
        """Test GET /api/products"""
        response = requests.get(f"{BASE_URL}/api/products", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/products returned {len(data)} products")
        return data
    
    def test_create_product(self, auth_headers):
        """Test POST /api/products"""
        test_product = {
            "name": f"TEST_Product_{uuid.uuid4().hex[:8]}",
            "category": "Milk",
            "unit": "liters",
            "price": 60.0,
            "cost_price": 45.0,
            "stock_quantity": 100,
            "low_stock_threshold": 10,
            "description": "Test product for API testing"
        }
        response = requests.post(f"{BASE_URL}/api/products", json=test_product, headers=auth_headers)
        assert response.status_code == 200, f"Create failed: {response.text}"
        data = response.json()
        assert data["name"] == test_product["name"]
        assert data["price"] == test_product["price"]
        assert "id" in data
        print(f"✓ Created product: {data['name']} (ID: {data['id']})")
        return data
    
    def test_get_product_by_id(self, auth_headers):
        """Test GET /api/products/{id}"""
        # First create a product
        test_product = {
            "name": f"TEST_GetById_{uuid.uuid4().hex[:8]}",
            "category": "Curd",
            "unit": "kg",
            "price": 80.0,
            "cost_price": 60.0,
            "stock_quantity": 50,
            "low_stock_threshold": 5
        }
        create_response = requests.post(f"{BASE_URL}/api/products", json=test_product, headers=auth_headers)
        product_id = create_response.json()["id"]
        
        # Then get by ID
        response = requests.get(f"{BASE_URL}/api/products/{product_id}", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == product_id
        assert data["name"] == test_product["name"]
        print(f"✓ GET /api/products/{product_id} returned correct product")
    
    def test_update_product(self, auth_headers):
        """Test PUT /api/products/{id}"""
        # Create product
        test_product = {
            "name": f"TEST_Update_{uuid.uuid4().hex[:8]}",
            "category": "Ghee",
            "unit": "kg",
            "price": 500.0,
            "cost_price": 400.0,
            "stock_quantity": 20,
            "low_stock_threshold": 5
        }
        create_response = requests.post(f"{BASE_URL}/api/products", json=test_product, headers=auth_headers)
        product_id = create_response.json()["id"]
        
        # Update product
        update_data = {"price": 550.0, "stock_quantity": 25}
        response = requests.put(f"{BASE_URL}/api/products/{product_id}", json=update_data, headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["price"] == 550.0
        assert data["stock_quantity"] == 25
        print(f"✓ Updated product {product_id}: price=550, stock=25")
    
    def test_delete_product(self, auth_headers):
        """Test DELETE /api/products/{id}"""
        # Create product
        test_product = {
            "name": f"TEST_Delete_{uuid.uuid4().hex[:8]}",
            "category": "Paneer",
            "unit": "kg",
            "price": 300.0,
            "cost_price": 250.0,
            "stock_quantity": 10,
            "low_stock_threshold": 2
        }
        create_response = requests.post(f"{BASE_URL}/api/products", json=test_product, headers=auth_headers)
        product_id = create_response.json()["id"]
        
        # Delete product
        response = requests.delete(f"{BASE_URL}/api/products/{product_id}", headers=auth_headers)
        assert response.status_code == 200
        
        # Verify deletion
        get_response = requests.get(f"{BASE_URL}/api/products/{product_id}", headers=auth_headers)
        assert get_response.status_code == 404
        print(f"✓ Deleted product {product_id} and verified removal")


class TestSuppliers:
    """Suppliers CRUD tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_suppliers(self, auth_headers):
        """Test GET /api/suppliers"""
        response = requests.get(f"{BASE_URL}/api/suppliers", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/suppliers returned {len(data)} suppliers")
    
    def test_create_supplier(self, auth_headers):
        """Test POST /api/suppliers"""
        test_supplier = {
            "name": f"TEST_Supplier_{uuid.uuid4().hex[:8]}",
            "contact_person": "Test Contact",
            "phone": "9876543210",
            "email": "test@supplier.com",
            "address": "Test Address, City"
        }
        response = requests.post(f"{BASE_URL}/api/suppliers", json=test_supplier, headers=auth_headers)
        assert response.status_code == 200, f"Create failed: {response.text}"
        data = response.json()
        assert data["name"] == test_supplier["name"]
        assert "id" in data
        print(f"✓ Created supplier: {data['name']}")
        return data


class TestPurchases:
    """Purchases API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_purchases(self, auth_headers):
        """Test GET /api/purchases"""
        response = requests.get(f"{BASE_URL}/api/purchases", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/purchases returned {len(data)} purchases")
    
    def test_create_purchase(self, auth_headers):
        """Test POST /api/purchases - creates purchase and updates stock"""
        # First get a product and supplier
        products_response = requests.get(f"{BASE_URL}/api/products", headers=auth_headers)
        products = products_response.json()
        
        suppliers_response = requests.get(f"{BASE_URL}/api/suppliers", headers=auth_headers)
        suppliers = suppliers_response.json()
        
        if not products or not suppliers:
            pytest.skip("No products or suppliers available for purchase test")
        
        product = products[0]
        supplier = suppliers[0]
        initial_stock = product["stock_quantity"]
        
        purchase_data = {
            "supplier_id": supplier["id"],
            "supplier_name": supplier["name"],
            "items": [{
                "product_id": product["id"],
                "product_name": product["name"],
                "quantity": 10,
                "unit_cost": product["cost_price"],
                "total_cost": 10 * product["cost_price"]
            }],
            "notes": "Test purchase"
        }
        
        response = requests.post(f"{BASE_URL}/api/purchases", json=purchase_data, headers=auth_headers)
        assert response.status_code == 200, f"Create purchase failed: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["supplier_name"] == supplier["name"]
        print(f"✓ Created purchase from {supplier['name']}, total: ₹{data['total_amount']}")
        
        # Verify stock was updated
        updated_product = requests.get(f"{BASE_URL}/api/products/{product['id']}", headers=auth_headers).json()
        assert updated_product["stock_quantity"] == initial_stock + 10
        print(f"✓ Stock updated: {initial_stock} → {updated_product['stock_quantity']}")


class TestSales:
    """Sales API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_sales(self, auth_headers):
        """Test GET /api/sales"""
        response = requests.get(f"{BASE_URL}/api/sales", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/sales returned {len(data)} sales")
    
    def test_create_sale(self, auth_headers):
        """Test POST /api/sales - creates sale and deducts stock"""
        # Get a product with stock
        products_response = requests.get(f"{BASE_URL}/api/products", headers=auth_headers)
        products = [p for p in products_response.json() if p["stock_quantity"] >= 5]
        
        if not products:
            pytest.skip("No products with sufficient stock for sale test")
        
        product = products[0]
        initial_stock = product["stock_quantity"]
        
        sale_data = {
            "items": [{
                "product_id": product["id"],
                "quantity": 2
            }],
            "customer_name": "Test Customer",
            "notes": "Test sale"
        }
        
        response = requests.post(f"{BASE_URL}/api/sales", json=sale_data, headers=auth_headers)
        assert response.status_code == 200, f"Create sale failed: {response.text}"
        data = response.json()
        assert "id" in data
        assert data["total_amount"] > 0
        assert data["total_profit"] >= 0
        print(f"✓ Created sale: ₹{data['total_amount']}, profit: ₹{data['total_profit']}")
        
        # Verify stock was deducted
        updated_product = requests.get(f"{BASE_URL}/api/products/{product['id']}", headers=auth_headers).json()
        assert updated_product["stock_quantity"] == initial_stock - 2
        print(f"✓ Stock deducted: {initial_stock} → {updated_product['stock_quantity']}")


class TestReports:
    """Reports API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_sales_report(self, auth_headers):
        """Test GET /api/reports/sales"""
        response = requests.get(f"{BASE_URL}/api/reports/sales", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "daily" in data
        assert "by_category" in data
        assert "total_revenue" in data
        assert "total_profit" in data
        assert "total_sales" in data
        print(f"✓ Sales report: Revenue=₹{data['total_revenue']}, Profit=₹{data['total_profit']}, Sales={data['total_sales']}")
    
    def test_purchases_report(self, auth_headers):
        """Test GET /api/reports/purchases"""
        response = requests.get(f"{BASE_URL}/api/reports/purchases", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "daily" in data
        assert "by_supplier" in data
        assert "total_amount" in data
        assert "total_purchases" in data
        print(f"✓ Purchases report: Total=₹{data['total_amount']}, Purchases={data['total_purchases']}")
    
    def test_stock_report(self, auth_headers):
        """Test GET /api/reports/stock"""
        response = requests.get(f"{BASE_URL}/api/reports/stock", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "by_category" in data
        assert "products" in data
        assert "total_value" in data
        print(f"✓ Stock report: Total value=₹{data['total_value']}, Categories={len(data['by_category'])}")


class TestAlerts:
    """Alerts API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_alerts(self, auth_headers):
        """Test GET /api/alerts"""
        response = requests.get(f"{BASE_URL}/api/alerts", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/alerts returned {len(data)} alerts")
    
    def test_get_unresolved_alerts(self, auth_headers):
        """Test GET /api/alerts?resolved=false"""
        response = requests.get(f"{BASE_URL}/api/alerts?resolved=false", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # All returned alerts should be unresolved
        for alert in data:
            assert alert.get("resolved") == False
        print(f"✓ GET /api/alerts?resolved=false returned {len(data)} unresolved alerts")


class TestDashboard:
    """Dashboard API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_dashboard_stats(self, auth_headers):
        """Test GET /api/dashboard/stats"""
        response = requests.get(f"{BASE_URL}/api/dashboard/stats", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "total_products" in data
        assert "low_stock_count" in data
        assert "total_suppliers" in data
        assert "total_revenue" in data
        assert "total_profit" in data
        assert "total_sales" in data
        assert "stock_value" in data
        print(f"✓ Dashboard stats: Products={data['total_products']}, Revenue=₹{data['total_revenue']}")
    
    def test_recent_sales(self, auth_headers):
        """Test GET /api/dashboard/recent-sales"""
        response = requests.get(f"{BASE_URL}/api/dashboard/recent-sales", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Recent sales: {len(data)} sales returned")
    
    def test_low_stock_products(self, auth_headers):
        """Test GET /api/dashboard/low-stock-products"""
        response = requests.get(f"{BASE_URL}/api/dashboard/low-stock-products", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Low stock products: {len(data)} products")


class TestCustomerOrders:
    """Customer Orders (Admin view) API tests"""
    
    @pytest.fixture
    def auth_headers(self):
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_customer_orders(self, auth_headers):
        """Test GET /api/customer-orders"""
        response = requests.get(f"{BASE_URL}/api/customer-orders", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ GET /api/customer-orders returned {len(data)} orders")


class TestShopAuth:
    """Customer Shop authentication tests"""
    
    def test_customer_login_success(self):
        """Test customer login with valid credentials"""
        response = requests.post(f"{BASE_URL}/api/shop/auth/login", json={
            "email": CUSTOMER_EMAIL,
            "password": CUSTOMER_PASSWORD
        })
        assert response.status_code == 200, f"Customer login failed: {response.text}"
        data = response.json()
        assert "access_token" in data
        assert "customer" in data
        assert data["customer"]["email"] == CUSTOMER_EMAIL
        print(f"✓ Customer login successful for {CUSTOMER_EMAIL}")
    
    def test_customer_login_invalid(self):
        """Test customer login with invalid credentials"""
        response = requests.post(f"{BASE_URL}/api/shop/auth/login", json={
            "email": "wrong@email.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("✓ Invalid customer credentials correctly rejected")


class TestShopProducts:
    """Shop products (public) API tests"""
    
    def test_shop_get_products(self):
        """Test GET /api/shop/products (public endpoint)"""
        response = requests.get(f"{BASE_URL}/api/shop/products")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        # Products should not include cost_price (hidden from customers)
        if data:
            assert "cost_price" not in data[0]
        print(f"✓ Shop products: {len(data)} products available")
    
    def test_shop_get_categories(self):
        """Test GET /api/shop/categories"""
        response = requests.get(f"{BASE_URL}/api/shop/categories")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"✓ Shop categories: {data}")


class TestShopCart:
    """Shop cart API tests"""
    
    @pytest.fixture
    def customer_headers(self):
        response = requests.post(f"{BASE_URL}/api/shop/auth/login", json={
            "email": CUSTOMER_EMAIL,
            "password": CUSTOMER_PASSWORD
        })
        token = response.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_cart(self, customer_headers):
        """Test GET /api/shop/cart"""
        response = requests.get(f"{BASE_URL}/api/shop/cart", headers=customer_headers)
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert "total" in data
        print(f"✓ Cart: {len(data['items'])} items, total=₹{data['total']}")
    
    def test_add_to_cart(self, customer_headers):
        """Test POST /api/shop/cart/add"""
        # Get a product
        products = requests.get(f"{BASE_URL}/api/shop/products").json()
        if not products:
            pytest.skip("No products available")
        
        product = products[0]
        response = requests.post(
            f"{BASE_URL}/api/shop/cart/add?product_id={product['id']}&quantity=1",
            headers=customer_headers
        )
        assert response.status_code == 200
        print(f"✓ Added {product['name']} to cart")
    
    def test_clear_cart(self, customer_headers):
        """Test DELETE /api/shop/cart/clear"""
        response = requests.delete(f"{BASE_URL}/api/shop/cart/clear", headers=customer_headers)
        assert response.status_code == 200
        
        # Verify cart is empty
        cart = requests.get(f"{BASE_URL}/api/shop/cart", headers=customer_headers).json()
        assert len(cart["items"]) == 0
        print("✓ Cart cleared successfully")


# Cleanup test data
@pytest.fixture(scope="session", autouse=True)
def cleanup_test_data():
    """Cleanup TEST_ prefixed data after all tests"""
    yield
    # Cleanup after tests
    try:
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        if response.status_code == 200:
            token = response.json()["access_token"]
            headers = {"Authorization": f"Bearer {token}"}
            
            # Get and delete test products
            products = requests.get(f"{BASE_URL}/api/products", headers=headers).json()
            for product in products:
                if product["name"].startswith("TEST_"):
                    requests.delete(f"{BASE_URL}/api/products/{product['id']}", headers=headers)
            
            # Get and delete test suppliers
            suppliers = requests.get(f"{BASE_URL}/api/suppliers", headers=headers).json()
            for supplier in suppliers:
                if supplier["name"].startswith("TEST_"):
                    requests.delete(f"{BASE_URL}/api/suppliers/{supplier['id']}", headers=headers)
            
            print("✓ Test data cleanup completed")
    except Exception as e:
        print(f"Cleanup warning: {e}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
