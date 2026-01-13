#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any, Optional

class FreshwalaAPITester:
    def __init__(self, base_url="https://freshwala-inventory.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.headers = {'Content-Type': 'application/json'}
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        
        # Test data storage
        self.user_id = None
        self.product_ids = []
        self.supplier_ids = []
        self.purchase_ids = []
        self.sale_ids = []

    def log_test(self, name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}: PASSED")
        else:
            print(f"❌ {name}: FAILED - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "response_data": response_data
        })

    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, expected_status: int = 200) -> tuple[bool, Dict]:
        """Make HTTP request and return success status and response data"""
        url = f"{self.api_url}/{endpoint}"
        headers = self.headers.copy()
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)
            else:
                return False, {"error": f"Unsupported method: {method}"}
            
            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}
            
            return success, response_data
            
        except Exception as e:
            return False, {"error": str(e)}

    def test_auth_register(self):
        """Test user registration"""
        test_email = f"test_{datetime.now().strftime('%H%M%S')}@freshwala.com"
        data = {
            "name": "Test User",
            "email": test_email,
            "password": "testpass123"
        }
        
        success, response = self.make_request('POST', 'auth/register', data, 200)
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            self.log_test("User Registration", True, f"Registered user: {test_email}")
            return True
        else:
            self.log_test("User Registration", False, f"Registration failed: {response}")
            return False

    def test_auth_login(self):
        """Test user login with admin credentials"""
        data = {
            "email": "admin@freshwala.com",
            "password": "admin123"
        }
        
        success, response = self.make_request('POST', 'auth/login', data, 200)
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            self.log_test("User Login (Admin)", True, "Admin login successful")
            return True
        else:
            # Try with registered user if admin login fails
            self.log_test("User Login (Admin)", False, f"Admin login failed, trying with registered user: {response}")
            return False

    def test_auth_me(self):
        """Test get current user"""
        if not self.token:
            self.log_test("Get Current User", False, "No token available")
            return False
            
        success, response = self.make_request('GET', 'auth/me', expected_status=200)
        
        if success and 'id' in response:
            self.log_test("Get Current User", True, f"User ID: {response['id']}")
            return True
        else:
            self.log_test("Get Current User", False, f"Failed to get user: {response}")
            return False

    def test_products_crud(self):
        """Test Products CRUD operations"""
        if not self.token:
            self.log_test("Products CRUD", False, "No authentication token")
            return False

        # Test Create Product
        product_data = {
            "name": "Test Milk",
            "category": "Milk",
            "unit": "liters",
            "price": 50.0,
            "cost_price": 40.0,
            "stock_quantity": 100.0,
            "low_stock_threshold": 10.0,
            "description": "Fresh cow milk"
        }
        
        success, response = self.make_request('POST', 'products', product_data, 200)
        if success and 'id' in response:
            product_id = response['id']
            self.product_ids.append(product_id)
            self.log_test("Create Product", True, f"Created product: {product_id}")
        else:
            self.log_test("Create Product", False, f"Failed to create product: {response}")
            return False

        # Test Get Products
        success, response = self.make_request('GET', 'products', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Get Products", True, f"Retrieved {len(response)} products")
        else:
            self.log_test("Get Products", False, f"Failed to get products: {response}")

        # Test Get Single Product
        success, response = self.make_request('GET', f'products/{product_id}', expected_status=200)
        if success and response.get('id') == product_id:
            self.log_test("Get Single Product", True, f"Retrieved product: {product_id}")
        else:
            self.log_test("Get Single Product", False, f"Failed to get product: {response}")

        # Test Update Product
        update_data = {"price": 55.0, "stock_quantity": 150.0}
        success, response = self.make_request('PUT', f'products/{product_id}', update_data, 200)
        if success and response.get('price') == 55.0:
            self.log_test("Update Product", True, f"Updated product price to 55.0")
        else:
            self.log_test("Update Product", False, f"Failed to update product: {response}")

        return True

    def test_suppliers_crud(self):
        """Test Suppliers CRUD operations"""
        if not self.token:
            self.log_test("Suppliers CRUD", False, "No authentication token")
            return False

        # Test Create Supplier
        supplier_data = {
            "name": "Test Dairy Farm",
            "contact_person": "John Doe",
            "phone": "9876543210",
            "email": "john@testdairy.com",
            "address": "123 Farm Road, Test City",
            "products_supplied": ["Milk", "Curd"]
        }
        
        success, response = self.make_request('POST', 'suppliers', supplier_data, 200)
        if success and 'id' in response:
            supplier_id = response['id']
            self.supplier_ids.append(supplier_id)
            self.log_test("Create Supplier", True, f"Created supplier: {supplier_id}")
        else:
            self.log_test("Create Supplier", False, f"Failed to create supplier: {response}")
            return False

        # Test Get Suppliers
        success, response = self.make_request('GET', 'suppliers', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Get Suppliers", True, f"Retrieved {len(response)} suppliers")
        else:
            self.log_test("Get Suppliers", False, f"Failed to get suppliers: {response}")

        # Test Update Supplier
        update_data = {"phone": "9876543211"}
        success, response = self.make_request('PUT', f'suppliers/{supplier_id}', update_data, 200)
        if success and response.get('phone') == "9876543211":
            self.log_test("Update Supplier", True, f"Updated supplier phone")
        else:
            self.log_test("Update Supplier", False, f"Failed to update supplier: {response}")

        return True

    def test_purchases(self):
        """Test Purchase operations"""
        if not self.token or not self.product_ids or not self.supplier_ids:
            self.log_test("Purchases", False, "Missing prerequisites (token, products, or suppliers)")
            return False

        # Test Create Purchase
        purchase_data = {
            "supplier_id": self.supplier_ids[0],
            "supplier_name": "Test Dairy Farm",
            "items": [
                {
                    "product_id": self.product_ids[0],
                    "product_name": "Test Milk",
                    "quantity": 50.0,
                    "unit_cost": 40.0,
                    "total_cost": 2000.0
                }
            ],
            "notes": "Test purchase"
        }
        
        success, response = self.make_request('POST', 'purchases', purchase_data, 200)
        if success and 'id' in response:
            purchase_id = response['id']
            self.purchase_ids.append(purchase_id)
            self.log_test("Create Purchase", True, f"Created purchase: {purchase_id}")
        else:
            self.log_test("Create Purchase", False, f"Failed to create purchase: {response}")
            return False

        # Test Get Purchases
        success, response = self.make_request('GET', 'purchases', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Get Purchases", True, f"Retrieved {len(response)} purchases")
        else:
            self.log_test("Get Purchases", False, f"Failed to get purchases: {response}")

        return True

    def test_sales(self):
        """Test Sales operations"""
        if not self.token or not self.product_ids:
            self.log_test("Sales", False, "Missing prerequisites (token or products)")
            return False

        # Test Create Sale
        sale_data = {
            "items": [
                {
                    "product_id": self.product_ids[0],
                    "quantity": 10.0
                }
            ],
            "customer_name": "Test Customer",
            "notes": "Test sale"
        }
        
        success, response = self.make_request('POST', 'sales', sale_data, 200)
        if success and 'id' in response:
            sale_id = response['id']
            self.sale_ids.append(sale_id)
            self.log_test("Create Sale", True, f"Created sale: {sale_id}")
        else:
            self.log_test("Create Sale", False, f"Failed to create sale: {response}")
            return False

        # Test Get Sales
        success, response = self.make_request('GET', 'sales', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Get Sales", True, f"Retrieved {len(response)} sales")
        else:
            self.log_test("Get Sales", False, f"Failed to get sales: {response}")

        return True

    def test_dashboard_stats(self):
        """Test Dashboard statistics"""
        if not self.token:
            self.log_test("Dashboard Stats", False, "No authentication token")
            return False

        success, response = self.make_request('GET', 'dashboard/stats', expected_status=200)
        if success and 'total_products' in response:
            self.log_test("Dashboard Stats", True, f"Stats: {response}")
        else:
            self.log_test("Dashboard Stats", False, f"Failed to get dashboard stats: {response}")

        # Test recent sales
        success, response = self.make_request('GET', 'dashboard/recent-sales', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Recent Sales", True, f"Retrieved {len(response)} recent sales")
        else:
            self.log_test("Recent Sales", False, f"Failed to get recent sales: {response}")

        # Test low stock products
        success, response = self.make_request('GET', 'dashboard/low-stock-products', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Low Stock Products", True, f"Retrieved {len(response)} low stock products")
        else:
            self.log_test("Low Stock Products", False, f"Failed to get low stock products: {response}")

        return True

    def test_reports(self):
        """Test Reports"""
        if not self.token:
            self.log_test("Reports", False, "No authentication token")
            return False

        # Test Sales Report
        success, response = self.make_request('GET', 'reports/sales', expected_status=200)
        if success and 'daily' in response and 'by_category' in response:
            self.log_test("Sales Report", True, f"Sales report generated")
        else:
            self.log_test("Sales Report", False, f"Failed to get sales report: {response}")

        # Test Purchases Report
        success, response = self.make_request('GET', 'reports/purchases', expected_status=200)
        if success and 'daily' in response and 'by_supplier' in response:
            self.log_test("Purchases Report", True, f"Purchases report generated")
        else:
            self.log_test("Purchases Report", False, f"Failed to get purchases report: {response}")

        # Test Stock Report
        success, response = self.make_request('GET', 'reports/stock', expected_status=200)
        if success and 'by_category' in response and 'products' in response:
            self.log_test("Stock Report", True, f"Stock report generated")
        else:
            self.log_test("Stock Report", False, f"Failed to get stock report: {response}")

        return True

    def test_alerts(self):
        """Test Low Stock Alerts"""
        if not self.token:
            self.log_test("Alerts", False, "No authentication token")
            return False

        # Test Get Alerts
        success, response = self.make_request('GET', 'alerts', expected_status=200)
        if success and isinstance(response, list):
            self.log_test("Get Alerts", True, f"Retrieved {len(response)} alerts")
        else:
            self.log_test("Get Alerts", False, f"Failed to get alerts: {response}")

        return True

    def cleanup(self):
        """Clean up test data"""
        if not self.token:
            return

        # Delete test products
        for product_id in self.product_ids:
            success, _ = self.make_request('DELETE', f'products/{product_id}', expected_status=200)
            if success:
                print(f"🧹 Cleaned up product: {product_id}")

        # Delete test suppliers
        for supplier_id in self.supplier_ids:
            success, _ = self.make_request('DELETE', f'suppliers/{supplier_id}', expected_status=200)
            if success:
                print(f"🧹 Cleaned up supplier: {supplier_id}")

    def run_all_tests(self):
        """Run all API tests"""
        print(f"🚀 Starting Freshwala API Tests")
        print(f"📍 Base URL: {self.base_url}")
        print("=" * 60)

        # Authentication Tests
        if not self.test_auth_register():
            print("❌ Registration failed, trying admin login...")
            if not self.test_auth_login():
                print("❌ Both registration and admin login failed. Stopping tests.")
                return False

        self.test_auth_me()

        # Core functionality tests
        self.test_products_crud()
        self.test_suppliers_crud()
        self.test_purchases()
        self.test_sales()
        
        # Dashboard and reporting tests
        self.test_dashboard_stats()
        self.test_reports()
        self.test_alerts()

        # Cleanup
        self.cleanup()

        # Print summary
        print("=" * 60)
        print(f"📊 Test Summary:")
        print(f"   Total Tests: {self.tests_run}")
        print(f"   Passed: {self.tests_passed}")
        print(f"   Failed: {self.tests_run - self.tests_passed}")
        print(f"   Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = FreshwalaAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/test_reports/backend_test_results.json', 'w') as f:
        json.dump({
            'timestamp': datetime.now().isoformat(),
            'total_tests': tester.tests_run,
            'passed_tests': tester.tests_passed,
            'success_rate': (tester.tests_passed/tester.tests_run*100) if tester.tests_run > 0 else 0,
            'results': tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())