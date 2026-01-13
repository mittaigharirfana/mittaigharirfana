from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'freshwala_db')]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'freshwala-secret-key-2024')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

# Create the main app
app = FastAPI(title="Freshwala Inventory Management System")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# ============== MODELS ==============

# User Models
class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: User

# Product Models
class ProductBase(BaseModel):
    name: str
    category: str  # Milk, Curd, Ghee, Paneer, Pickles
    unit: str  # liters, kg, pieces
    price: float
    cost_price: float
    stock_quantity: float = 0
    low_stock_threshold: float = 10
    description: Optional[str] = None

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    unit: Optional[str] = None
    price: Optional[float] = None
    cost_price: Optional[float] = None
    stock_quantity: Optional[float] = None
    low_stock_threshold: Optional[float] = None
    description: Optional[str] = None

class Product(ProductBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Supplier Models
class SupplierBase(BaseModel):
    name: str
    contact_person: str
    phone: str
    email: Optional[EmailStr] = None
    address: str
    products_supplied: List[str] = []  # Product categories

class SupplierCreate(SupplierBase):
    pass

class SupplierUpdate(BaseModel):
    name: Optional[str] = None
    contact_person: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[EmailStr] = None
    address: Optional[str] = None
    products_supplied: Optional[List[str]] = None

class Supplier(SupplierBase):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Purchase Models
class PurchaseItem(BaseModel):
    product_id: str
    product_name: str
    quantity: float
    unit_cost: float
    total_cost: float

class PurchaseCreate(BaseModel):
    supplier_id: str
    supplier_name: str
    items: List[PurchaseItem]
    notes: Optional[str] = None

class Purchase(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    supplier_id: str
    supplier_name: str
    items: List[PurchaseItem]
    total_amount: float
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Sale Models
class SaleItem(BaseModel):
    product_id: str
    product_name: str
    quantity: float
    unit_price: float
    cost_price: float
    total_price: float
    profit: float

class SaleCreate(BaseModel):
    items: List[dict]  # Will be processed to SaleItem
    customer_name: Optional[str] = None
    notes: Optional[str] = None

class Sale(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    items: List[SaleItem]
    total_amount: float
    total_profit: float
    customer_name: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Alert Models
class LowStockAlert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    product_id: str
    product_name: str
    current_stock: float
    threshold: float
    resolved: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved_at: Optional[datetime] = None

# ============== HELPER FUNCTIONS ==============

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(user_id: str, email: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    payload = {
        "user_id": user_id,
        "email": email,
        "exp": expire
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def check_and_create_low_stock_alert(product: dict):
    """Check if product is low on stock and create alert if needed"""
    if product['stock_quantity'] <= product['low_stock_threshold']:
        # Check if unresolved alert already exists
        existing = await db.alerts.find_one({
            "product_id": product['id'],
            "resolved": False
        })
        if not existing:
            alert = LowStockAlert(
                product_id=product['id'],
                product_name=product['name'],
                current_stock=product['stock_quantity'],
                threshold=product['low_stock_threshold']
            )
            alert_dict = alert.model_dump()
            alert_dict['created_at'] = alert_dict['created_at'].isoformat()
            await db.alerts.insert_one(alert_dict)

async def resolve_low_stock_alert(product_id: str):
    """Resolve alert if stock is replenished"""
    await db.alerts.update_many(
        {"product_id": product_id, "resolved": False},
        {"$set": {"resolved": True, "resolved_at": datetime.now(timezone.utc).isoformat()}}
    )

# ============== AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    # Check if email exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(name=user_data.name, email=user_data.email)
    user_dict = user.model_dump()
    user_dict['password_hash'] = hash_password(user_data.password)
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_access_token(user.id, user.email)
    return TokenResponse(access_token=token, user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token(user['id'], user['email'])
    user_obj = User(id=user['id'], name=user['name'], email=user['email'])
    return TokenResponse(access_token=token, user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: dict = Depends(get_current_user)):
    return User(**current_user)

# ============== PRODUCTS ROUTES ==============

@api_router.post("/products", response_model=Product)
async def create_product(product_data: ProductCreate, current_user: dict = Depends(get_current_user)):
    product = Product(**product_data.model_dump())
    product_dict = product.model_dump()
    product_dict['created_at'] = product_dict['created_at'].isoformat()
    product_dict['updated_at'] = product_dict['updated_at'].isoformat()
    
    await db.products.insert_one(product_dict)
    await check_and_create_low_stock_alert(product_dict)
    return product

@api_router.get("/products", response_model=List[Product])
async def get_products(
    category: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if category:
        query["category"] = category
    
    products = await db.products.find(query, {"_id": 0}).to_list(1000)
    return products

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str, current_user: dict = Depends(get_current_user)):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(
    product_id: str,
    product_data: ProductUpdate,
    current_user: dict = Depends(get_current_user)
):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = {k: v for k, v in product_data.model_dump().items() if v is not None}
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.products.update_one({"id": product_id}, {"$set": update_data})
    
    updated_product = await db.products.find_one({"id": product_id}, {"_id": 0})
    
    # Check stock alerts
    if updated_product['stock_quantity'] > updated_product['low_stock_threshold']:
        await resolve_low_stock_alert(product_id)
    else:
        await check_and_create_low_stock_alert(updated_product)
    
    return updated_product

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    await db.alerts.delete_many({"product_id": product_id})
    return {"message": "Product deleted successfully"}

# ============== SUPPLIERS ROUTES ==============

@api_router.post("/suppliers", response_model=Supplier)
async def create_supplier(supplier_data: SupplierCreate, current_user: dict = Depends(get_current_user)):
    supplier = Supplier(**supplier_data.model_dump())
    supplier_dict = supplier.model_dump()
    supplier_dict['created_at'] = supplier_dict['created_at'].isoformat()
    supplier_dict['updated_at'] = supplier_dict['updated_at'].isoformat()
    
    await db.suppliers.insert_one(supplier_dict)
    return supplier

@api_router.get("/suppliers", response_model=List[Supplier])
async def get_suppliers(current_user: dict = Depends(get_current_user)):
    suppliers = await db.suppliers.find({}, {"_id": 0}).to_list(1000)
    return suppliers

@api_router.get("/suppliers/{supplier_id}", response_model=Supplier)
async def get_supplier(supplier_id: str, current_user: dict = Depends(get_current_user)):
    supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return supplier

@api_router.put("/suppliers/{supplier_id}", response_model=Supplier)
async def update_supplier(
    supplier_id: str,
    supplier_data: SupplierUpdate,
    current_user: dict = Depends(get_current_user)
):
    supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")
    
    update_data = {k: v for k, v in supplier_data.model_dump().items() if v is not None}
    update_data['updated_at'] = datetime.now(timezone.utc).isoformat()
    
    await db.suppliers.update_one({"id": supplier_id}, {"$set": update_data})
    updated_supplier = await db.suppliers.find_one({"id": supplier_id}, {"_id": 0})
    return updated_supplier

@api_router.delete("/suppliers/{supplier_id}")
async def delete_supplier(supplier_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.suppliers.delete_one({"id": supplier_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"message": "Supplier deleted successfully"}

# ============== PURCHASES ROUTES ==============

@api_router.post("/purchases", response_model=Purchase)
async def create_purchase(purchase_data: PurchaseCreate, current_user: dict = Depends(get_current_user)):
    total_amount = sum(item.total_cost for item in purchase_data.items)
    
    purchase = Purchase(
        supplier_id=purchase_data.supplier_id,
        supplier_name=purchase_data.supplier_name,
        items=purchase_data.items,
        total_amount=total_amount,
        notes=purchase_data.notes
    )
    
    purchase_dict = purchase.model_dump()
    purchase_dict['created_at'] = purchase_dict['created_at'].isoformat()
    
    # Update product stock
    for item in purchase_data.items:
        await db.products.update_one(
            {"id": item.product_id},
            {"$inc": {"stock_quantity": item.quantity}}
        )
        # Check if alert should be resolved
        product = await db.products.find_one({"id": item.product_id}, {"_id": 0})
        if product and product['stock_quantity'] > product['low_stock_threshold']:
            await resolve_low_stock_alert(item.product_id)
    
    await db.purchases.insert_one(purchase_dict)
    return purchase

@api_router.get("/purchases", response_model=List[Purchase])
async def get_purchases(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date
        else:
            query["created_at"] = {"$lte": end_date}
    
    purchases = await db.purchases.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return purchases

@api_router.get("/purchases/{purchase_id}", response_model=Purchase)
async def get_purchase(purchase_id: str, current_user: dict = Depends(get_current_user)):
    purchase = await db.purchases.find_one({"id": purchase_id}, {"_id": 0})
    if not purchase:
        raise HTTPException(status_code=404, detail="Purchase not found")
    return purchase

# ============== SALES ROUTES ==============

@api_router.post("/sales", response_model=Sale)
async def create_sale(sale_data: SaleCreate, current_user: dict = Depends(get_current_user)):
    sale_items = []
    total_amount = 0
    total_profit = 0
    
    for item in sale_data.items:
        # Get product details
        product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
        if not product:
            raise HTTPException(status_code=404, detail=f"Product {item['product_id']} not found")
        
        if product['stock_quantity'] < item['quantity']:
            raise HTTPException(
                status_code=400, 
                detail=f"Insufficient stock for {product['name']}. Available: {product['stock_quantity']}"
            )
        
        item_total = item['quantity'] * product['price']
        item_profit = (product['price'] - product['cost_price']) * item['quantity']
        
        sale_item = SaleItem(
            product_id=item['product_id'],
            product_name=product['name'],
            quantity=item['quantity'],
            unit_price=product['price'],
            cost_price=product['cost_price'],
            total_price=item_total,
            profit=item_profit
        )
        sale_items.append(sale_item)
        total_amount += item_total
        total_profit += item_profit
        
        # Deduct stock
        new_stock = product['stock_quantity'] - item['quantity']
        await db.products.update_one(
            {"id": item['product_id']},
            {"$set": {"stock_quantity": new_stock, "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
        
        # Check for low stock alert
        if new_stock <= product['low_stock_threshold']:
            await check_and_create_low_stock_alert({**product, 'stock_quantity': new_stock})
    
    sale = Sale(
        items=sale_items,
        total_amount=total_amount,
        total_profit=total_profit,
        customer_name=sale_data.customer_name,
        notes=sale_data.notes
    )
    
    sale_dict = sale.model_dump()
    sale_dict['created_at'] = sale_dict['created_at'].isoformat()
    
    await db.sales.insert_one(sale_dict)
    return sale

@api_router.get("/sales", response_model=List[Sale])
async def get_sales(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date
        else:
            query["created_at"] = {"$lte": end_date}
    
    sales = await db.sales.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return sales

@api_router.get("/sales/{sale_id}", response_model=Sale)
async def get_sale(sale_id: str, current_user: dict = Depends(get_current_user)):
    sale = await db.sales.find_one({"id": sale_id}, {"_id": 0})
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return sale

# ============== ALERTS ROUTES ==============

@api_router.get("/alerts", response_model=List[LowStockAlert])
async def get_alerts(
    resolved: Optional[bool] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if resolved is not None:
        query["resolved"] = resolved
    
    alerts = await db.alerts.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return alerts

@api_router.put("/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.alerts.update_one(
        {"id": alert_id},
        {"$set": {"resolved": True, "resolved_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"message": "Alert resolved successfully"}

# ============== DASHBOARD ROUTES ==============

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    # Total products
    total_products = await db.products.count_documents({})
    
    # Low stock products
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    low_stock_count = sum(1 for p in products if p['stock_quantity'] <= p['low_stock_threshold'])
    
    # Total suppliers
    total_suppliers = await db.suppliers.count_documents({})
    
    # Total revenue and profit from sales
    sales = await db.sales.find({}, {"_id": 0}).to_list(1000)
    total_revenue = sum(s.get('total_amount', 0) for s in sales)
    total_profit = sum(s.get('total_profit', 0) for s in sales)
    total_sales = len(sales)
    
    # Stock value
    stock_value = sum(p['stock_quantity'] * p['cost_price'] for p in products)
    
    return {
        "total_products": total_products,
        "low_stock_count": low_stock_count,
        "total_suppliers": total_suppliers,
        "total_revenue": round(total_revenue, 2),
        "total_profit": round(total_profit, 2),
        "total_sales": total_sales,
        "stock_value": round(stock_value, 2)
    }

@api_router.get("/dashboard/recent-sales")
async def get_recent_sales(limit: int = 5, current_user: dict = Depends(get_current_user)):
    sales = await db.sales.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return sales

@api_router.get("/dashboard/low-stock-products")
async def get_low_stock_products(current_user: dict = Depends(get_current_user)):
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    low_stock = [p for p in products if p['stock_quantity'] <= p['low_stock_threshold']]
    return low_stock

# ============== REPORTS ROUTES ==============

@api_router.get("/reports/sales")
async def get_sales_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date
        else:
            query["created_at"] = {"$lte": end_date}
    
    sales = await db.sales.find(query, {"_id": 0}).to_list(1000)
    
    # Group by date
    daily_sales = {}
    category_sales = {}
    
    for sale in sales:
        date = sale['created_at'][:10] if isinstance(sale['created_at'], str) else sale['created_at'].strftime('%Y-%m-%d')
        if date not in daily_sales:
            daily_sales[date] = {"date": date, "revenue": 0, "profit": 0, "count": 0}
        daily_sales[date]['revenue'] += sale.get('total_amount', 0)
        daily_sales[date]['profit'] += sale.get('total_profit', 0)
        daily_sales[date]['count'] += 1
        
        # Category breakdown
        for item in sale.get('items', []):
            product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
            if product:
                cat = product.get('category', 'Other')
                if cat not in category_sales:
                    category_sales[cat] = 0
                category_sales[cat] += item.get('total_price', 0)
    
    return {
        "daily": list(daily_sales.values()),
        "by_category": [{"category": k, "value": round(v, 2)} for k, v in category_sales.items()],
        "total_revenue": round(sum(s.get('total_amount', 0) for s in sales), 2),
        "total_profit": round(sum(s.get('total_profit', 0) for s in sales), 2),
        "total_sales": len(sales)
    }

@api_router.get("/reports/purchases")
async def get_purchases_report(
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if start_date:
        query["created_at"] = {"$gte": start_date}
    if end_date:
        if "created_at" in query:
            query["created_at"]["$lte"] = end_date
        else:
            query["created_at"] = {"$lte": end_date}
    
    purchases = await db.purchases.find(query, {"_id": 0}).to_list(1000)
    
    # Group by date
    daily_purchases = {}
    supplier_purchases = {}
    
    for purchase in purchases:
        date = purchase['created_at'][:10] if isinstance(purchase['created_at'], str) else purchase['created_at'].strftime('%Y-%m-%d')
        if date not in daily_purchases:
            daily_purchases[date] = {"date": date, "amount": 0, "count": 0}
        daily_purchases[date]['amount'] += purchase.get('total_amount', 0)
        daily_purchases[date]['count'] += 1
        
        # Supplier breakdown
        supplier = purchase.get('supplier_name', 'Unknown')
        if supplier not in supplier_purchases:
            supplier_purchases[supplier] = 0
        supplier_purchases[supplier] += purchase.get('total_amount', 0)
    
    return {
        "daily": list(daily_purchases.values()),
        "by_supplier": [{"supplier": k, "value": round(v, 2)} for k, v in supplier_purchases.items()],
        "total_amount": round(sum(p.get('total_amount', 0) for p in purchases), 2),
        "total_purchases": len(purchases)
    }

@api_router.get("/reports/stock")
async def get_stock_report(current_user: dict = Depends(get_current_user)):
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    
    # Group by category
    category_stock = {}
    for product in products:
        cat = product.get('category', 'Other')
        if cat not in category_stock:
            category_stock[cat] = {"quantity": 0, "value": 0}
        category_stock[cat]['quantity'] += product['stock_quantity']
        category_stock[cat]['value'] += product['stock_quantity'] * product['cost_price']
    
    return {
        "by_category": [
            {"category": k, "quantity": round(v['quantity'], 2), "value": round(v['value'], 2)} 
            for k, v in category_stock.items()
        ],
        "products": [
            {
                "name": p['name'],
                "category": p['category'],
                "stock": p['stock_quantity'],
                "value": round(p['stock_quantity'] * p['cost_price'], 2),
                "low_stock": p['stock_quantity'] <= p['low_stock_threshold']
            }
            for p in products
        ],
        "total_value": round(sum(p['stock_quantity'] * p['cost_price'] for p in products), 2)
    }

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Freshwala Inventory Management System API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
