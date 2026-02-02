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
import razorpay
import urllib.parse
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'freshwala_db')]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET')
if not SECRET_KEY:
    raise ValueError("JWT_SECRET environment variable is required")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

# Freshwala Contact Info
FRESHWALA_PHONE = "8125995777"
FRESHWALA_WHATSAPP = "8978152777"
FRESHWALA_EMAIL = "info@freshwala.online"

# Razorpay Configuration
razorpay_client = razorpay.Client(
    auth=(os.environ.get('RAZORPAY_KEY_ID', ''), os.environ.get('RAZORPAY_KEY_SECRET', ''))
)

# Create the main app
app = FastAPI(title="Freshwala Inventory Management System")

# Create routers
api_router = APIRouter(prefix="/api")
shop_router = APIRouter(prefix="/api/shop")

# Security
security = HTTPBearer()

# ============== MODELS ==============

# User Models (Admin)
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

# Customer Models
class CustomerCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    phone: str

class Customer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: EmailStr
    phone: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CustomerTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    customer: Customer

# Address Models
class AddressCreate(BaseModel):
    label: str  # Home, Office, etc.
    full_name: str
    phone: str
    address_line1: str
    address_line2: Optional[str] = None
    city: str
    state: str
    pincode: str
    is_default: bool = False

class Address(AddressCreate):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str

# Cart Models
class CartItem(BaseModel):
    product_id: str
    product_name: str
    quantity: float
    price: float
    image_url: Optional[str] = None

class Cart(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    items: List[CartItem] = []
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Customer Order Models
class CustomerOrderCreate(BaseModel):
    address_id: str
    payment_method: str  # "cod" or "razorpay"
    notes: Optional[str] = None

class CustomerOrder(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    order_number: str
    customer_id: str
    customer_name: str
    customer_email: str
    customer_phone: str
    items: List[CartItem]
    subtotal: float
    delivery_charge: float = 0
    total_amount: float
    address: dict
    payment_method: str
    payment_status: str = "pending"  # pending, paid, failed
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    order_status: str = "placed"  # placed, confirmed, preparing, out_for_delivery, delivered, cancelled
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Subscription Models
class SubscriptionPlanCreate(BaseModel):
    product_id: str
    quantity: float
    frequency: str  # daily, alternate_days, weekly
    delivery_time: str = "morning"  # morning (7-9am) or evening (7-8pm)
    address_id: str
    start_date: str
    payment_method: str

class SubscriptionPlan(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    product_id: str
    product_name: str
    quantity: float
    price_per_unit: float
    frequency: str
    delivery_time: str = "morning"
    address: dict
    start_date: str
    next_delivery: str
    payment_method: str
    status: str = "active"  # active, paused, cancelled
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============== REGULAR SUBSCRIPTION CUSTOMERS ==============
class RegularCustomerCreate(BaseModel):
    name: str
    phone: str
    address: Optional[str] = None
    area: str  # Required - for route planning
    # Product quantities (in liters)
    buffalo_qty: float = 0
    cow_qty: float = 0
    curd_qty: float = 0
    vijaya_toned_qty: float = 0
    vijaya_standard_qty: float = 0
    vijaya_gold_qty: float = 0
    # Prices per liter
    buffalo_price: float = 100.0
    cow_price: float = 100.0
    curd_price: float = 120.0
    vijaya_toned_price: float = 60.0
    vijaya_standard_price: float = 64.0
    vijaya_gold_price: float = 78.0
    delivery_time: str = "morning"  # morning (7-9am), evening (7-8pm)
    delivery_frequency: str = "daily"  # daily, alternate, weekly
    start_date: str
    notes: Optional[str] = None

class RegularCustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    area: Optional[str] = None
    buffalo_qty: Optional[float] = None
    cow_qty: Optional[float] = None
    curd_qty: Optional[float] = None
    vijaya_toned_qty: Optional[float] = None
    vijaya_standard_qty: Optional[float] = None
    vijaya_gold_qty: Optional[float] = None
    buffalo_price: Optional[float] = None
    cow_price: Optional[float] = None
    curd_price: Optional[float] = None
    vijaya_toned_price: Optional[float] = None
    vijaya_standard_price: Optional[float] = None
    vijaya_gold_price: Optional[float] = None
    delivery_time: Optional[str] = None
    delivery_frequency: Optional[str] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class RegularCustomer(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    phone: str
    address: Optional[str] = None
    area: str  # Required
    buffalo_qty: float = 0
    cow_qty: float = 0
    curd_qty: float = 0
    vijaya_toned_qty: float = 0
    vijaya_standard_qty: float = 0
    vijaya_gold_qty: float = 0
    buffalo_price: float = 100.0
    cow_price: float = 100.0
    curd_price: float = 120.0
    vijaya_toned_price: float = 60.0
    vijaya_standard_price: float = 64.0
    vijaya_gold_price: float = 78.0
    delivery_time: str = "morning"
    delivery_frequency: str = "daily"  # daily, alternate, weekly
    start_date: str
    status: str = "active"  # active, paused, cancelled
    notes: Optional[str] = None
    advance_balance: float = 0.0  # advance payment balance
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DailyDeliveryCreate(BaseModel):
    customer_id: str
    buffalo_qty: float = 0
    cow_qty: float = 0
    curd_qty: float = 0
    vijaya_toned_qty: float = 0
    vijaya_standard_qty: float = 0
    vijaya_gold_qty: float = 0
    date: str  # YYYY-MM-DD
    notes: Optional[str] = None

class DailyDelivery(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    customer_name: str
    buffalo_qty: float = 0
    cow_qty: float = 0
    curd_qty: float = 0
    vijaya_toned_qty: float = 0
    vijaya_standard_qty: float = 0
    vijaya_gold_qty: float = 0
    total_amount: float = 0
    date: str
    delivery_time: str
    status: str = "delivered"  # delivered, missed, paused
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MonthlyBill(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    customer_id: str
    customer_name: str
    month: str  # YYYY-MM
    total_deliveries: int
    buffalo_total: float = 0
    cow_total: float = 0
    curd_total: float = 0
    vijaya_toned_total: float = 0
    vijaya_standard_total: float = 0
    vijaya_gold_total: float = 0
    total_amount: float
    advance_used: float = 0.0
    final_amount: float
    payment_status: str = "pending"  # pending, partial, paid
    amount_paid: float = 0.0
    payment_date: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PaymentCreate(BaseModel):
    customer_id: str
    amount: float
    payment_type: str = "monthly"  # monthly, advance
    month: Optional[str] = None  # for monthly payments
    notes: Optional[str] = None

# Product Models
class ProductBase(BaseModel):
    name: str
    category: str
    unit: str
    price: float
    cost_price: float
    stock_quantity: float = 0
    low_stock_threshold: float = 10
    description: Optional[str] = None
    image_url: Optional[str] = None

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
    image_url: Optional[str] = None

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
    products_supplied: List[str] = []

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
    items: List[dict]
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
    source: str = "admin"  # admin or shop
    customer_order_id: Optional[str] = None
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

def create_access_token(user_id: str, email: str, user_type: str = "admin") -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    payload = {
        "user_id": user_id,
        "email": email,
        "user_type": user_type,
        "exp": expire
    }
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        user_type = payload.get("user_type", "admin")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        if user_type == "customer":
            user = await db.customers.find_one({"id": user_id}, {"_id": 0})
        else:
            user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        user['user_type'] = user_type
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_customer(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        user_type = payload.get("user_type")
        if user_id is None or user_type != "customer":
            raise HTTPException(status_code=401, detail="Invalid token")
        customer = await db.customers.find_one({"id": user_id}, {"_id": 0})
        if customer is None:
            raise HTTPException(status_code=401, detail="Customer not found")
        return customer
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def check_and_create_low_stock_alert(product: dict):
    if product['stock_quantity'] <= product['low_stock_threshold']:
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
    await db.alerts.update_many(
        {"product_id": product_id, "resolved": False},
        {"$set": {"resolved": True, "resolved_at": datetime.now(timezone.utc).isoformat()}}
    )

def generate_order_number():
    import random
    return f"FW{datetime.now().strftime('%Y%m%d')}{random.randint(1000, 9999)}"

# ============== NOTIFICATION FUNCTIONS ==============

def generate_whatsapp_link(order):
    """Generate WhatsApp notification link for new order"""
    items_text = ", ".join([f"{item['product_name']} x{item['quantity']}" for item in order.get('items', [])])
    address = order.get('address', {})
    address_text = f"{address.get('address_line1', '')}, {address.get('city', '')} - {address.get('pincode', '')}"
    
    message = f"""🆕 *New Order Received!*

📦 *Order #:* {order.get('order_number', 'N/A')}
👤 *Customer:* {order.get('customer_name', 'N/A')}
📞 *Phone:* {order.get('customer_phone', 'N/A')}

🛒 *Items:*
{items_text}

💰 *Total:* ₹{order.get('total_amount', 0)}
💳 *Payment:* {order.get('payment_method', 'N/A').upper()}

📍 *Delivery Address:*
{address_text}

⏰ *Order Time:* {datetime.now().strftime('%d-%m-%Y %I:%M %p')}"""
    
    encoded_message = urllib.parse.quote(message)
    return f"https://wa.me/91{FRESHWALA_WHATSAPP}?text={encoded_message}"

async def send_order_notification_email(order):
    """Send email notification for new order"""
    try:
        items_html = "".join([f"<li>{item['product_name']} x {item['quantity']} = ₹{item['price'] * item['quantity']}</li>" for item in order.get('items', [])])
        address = order.get('address', {})
        
        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px;">
            <h2 style="color: #2563eb;">🆕 New Order Received!</h2>
            <div style="background: #f0f9ff; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <p><strong>Order #:</strong> {order.get('order_number', 'N/A')}</p>
                <p><strong>Customer:</strong> {order.get('customer_name', 'N/A')}</p>
                <p><strong>Phone:</strong> {order.get('customer_phone', 'N/A')}</p>
                <p><strong>Email:</strong> {order.get('customer_email', 'N/A')}</p>
            </div>
            
            <h3>🛒 Order Items:</h3>
            <ul>{items_html}</ul>
            
            <div style="background: #ecfdf5; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <p><strong>Subtotal:</strong> ₹{order.get('subtotal', 0)}</p>
                <p><strong>Delivery:</strong> ₹{order.get('delivery_charge', 0)}</p>
                <p style="font-size: 18px;"><strong>Total:</strong> ₹{order.get('total_amount', 0)}</p>
                <p><strong>Payment:</strong> {order.get('payment_method', 'N/A').upper()}</p>
            </div>
            
            <h3>📍 Delivery Address:</h3>
            <p>{address.get('full_name', '')}<br>
            {address.get('address_line1', '')}<br>
            {address.get('city', '')}, {address.get('state', '')} - {address.get('pincode', '')}<br>
            📞 {address.get('phone', '')}</p>
            
            <hr>
            <p style="color: #666; font-size: 12px;">This is an automated notification from Freshwala Dairy Shop</p>
        </body>
        </html>
        """
        
        # Log the notification (email sending would require SMTP setup)
        logger.info(f"📧 Order notification for {order.get('order_number')}: Email to {FRESHWALA_EMAIL}")
        logger.info(f"📱 WhatsApp link: {generate_whatsapp_link(order)}")
        
        # Store notification in database for admin to see
        notification = {
            "id": str(uuid.uuid4()),
            "type": "new_order",
            "order_id": order.get('id'),
            "order_number": order.get('order_number'),
            "customer_name": order.get('customer_name'),
            "total_amount": order.get('total_amount'),
            "whatsapp_link": generate_whatsapp_link(order),
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.notifications.insert_one(notification)
        
        return True
    except Exception as e:
        logger.error(f"Failed to send notification: {e}")
        return False

# ============== ADMIN AUTH ROUTES ==============

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(name=user_data.name, email=user_data.email)
    user_dict = user.model_dump()
    user_dict['password_hash'] = hash_password(user_data.password)
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_access_token(user.id, user.email, "admin")
    return TokenResponse(access_token=token, user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token(user['id'], user['email'], "admin")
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
    
    for item in purchase_data.items:
        await db.products.update_one(
            {"id": item.product_id},
            {"$inc": {"stock_quantity": item.quantity}}
        )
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
        
        new_stock = product['stock_quantity'] - item['quantity']
        await db.products.update_one(
            {"id": item['product_id']},
            {"$set": {"stock_quantity": new_stock, "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
        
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
    total_products = await db.products.count_documents({})
    
    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    low_stock_count = sum(1 for p in products if p['stock_quantity'] <= p['low_stock_threshold'])
    
    total_suppliers = await db.suppliers.count_documents({})
    
    sales = await db.sales.find({}, {"_id": 0}).to_list(1000)
    total_revenue = sum(s.get('total_amount', 0) for s in sales)
    total_profit = sum(s.get('total_profit', 0) for s in sales)
    total_sales = len(sales)
    
    stock_value = sum(p['stock_quantity'] * p['cost_price'] for p in products)
    
    # Customer orders count
    customer_orders = await db.customer_orders.count_documents({})
    
    return {
        "total_products": total_products,
        "low_stock_count": low_stock_count,
        "total_suppliers": total_suppliers,
        "total_revenue": round(total_revenue, 2),
        "total_profit": round(total_profit, 2),
        "total_sales": total_sales,
        "stock_value": round(stock_value, 2),
        "customer_orders": customer_orders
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
    
    daily_sales = {}
    category_sales = {}
    
    for sale in sales:
        date = sale['created_at'][:10] if isinstance(sale['created_at'], str) else sale['created_at'].strftime('%Y-%m-%d')
        if date not in daily_sales:
            daily_sales[date] = {"date": date, "revenue": 0, "profit": 0, "count": 0}
        daily_sales[date]['revenue'] += sale.get('total_amount', 0)
        daily_sales[date]['profit'] += sale.get('total_profit', 0)
        daily_sales[date]['count'] += 1
        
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
    
    daily_purchases = {}
    supplier_purchases = {}
    
    for purchase in purchases:
        date = purchase['created_at'][:10] if isinstance(purchase['created_at'], str) else purchase['created_at'].strftime('%Y-%m-%d')
        if date not in daily_purchases:
            daily_purchases[date] = {"date": date, "amount": 0, "count": 0}
        daily_purchases[date]['amount'] += purchase.get('total_amount', 0)
        daily_purchases[date]['count'] += 1
        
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

# ============== REGULAR SUBSCRIPTION CUSTOMERS ==============

@api_router.get("/regular-customers")
async def get_regular_customers(
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if status:
        query["status"] = status
    customers = await db.regular_customers.find(query, {"_id": 0}).sort("name", 1).to_list(1000)
    return customers

@api_router.post("/regular-customers")
async def create_regular_customer(
    customer_data: RegularCustomerCreate,
    current_user: dict = Depends(get_current_user)
):
    customer = RegularCustomer(**customer_data.model_dump())
    await db.regular_customers.insert_one(customer.model_dump())
    return {k: v for k, v in customer.model_dump().items() if k != '_id'}

@api_router.get("/regular-customers/summary")
async def get_customers_summary(
    current_user: dict = Depends(get_current_user)
):
    customers = await db.regular_customers.find({}, {"_id": 0}).to_list(1000)
    active = len([c for c in customers if c.get("status") == "active"])
    paused = len([c for c in customers if c.get("status") == "paused"])
    
    # Get current month bills
    current_month = datetime.now().strftime("%Y-%m")
    bills = await db.monthly_bills.find({"month": current_month}, {"_id": 0}).to_list(1000)
    pending_amount = sum(b["final_amount"] - b.get("amount_paid", 0) for b in bills if b["payment_status"] != "paid")
    
    # Today's deliveries
    today = datetime.now().strftime("%Y-%m-%d")
    today_deliveries = await db.daily_deliveries.count_documents({"date": today, "status": "delivered"})
    
    return {
        "total_customers": len(customers),
        "active_customers": active,
        "paused_customers": paused,
        "pending_amount": pending_amount,
        "today_deliveries": today_deliveries,
        "current_month": current_month
    }

@api_router.get("/regular-customers/{customer_id}")
async def get_regular_customer(
    customer_id: str,
    current_user: dict = Depends(get_current_user)
):
    customer = await db.regular_customers.find_one({"id": customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    return customer

@api_router.put("/regular-customers/{customer_id}")
async def update_regular_customer(
    customer_id: str,
    update_data: RegularCustomerUpdate,
    current_user: dict = Depends(get_current_user)
):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.regular_customers.update_one(
        {"id": customer_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer updated successfully"}

@api_router.delete("/regular-customers/{customer_id}")
async def delete_regular_customer(
    customer_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.regular_customers.delete_one({"id": customer_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    return {"message": "Customer deleted successfully"}

# Daily Deliveries
@api_router.get("/daily-deliveries")
async def get_daily_deliveries(
    date: Optional[str] = None,
    customer_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if date:
        query["date"] = date
    if customer_id:
        query["customer_id"] = customer_id
    deliveries = await db.daily_deliveries.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return deliveries

@api_router.post("/daily-deliveries/mark-all")
async def mark_all_deliveries(
    date: str,
    current_user: dict = Depends(get_current_user)
):
    """Mark deliveries for all active customers for a specific date based on their frequency"""
    from datetime import datetime as dt
    
    # Get all active customers
    customers = await db.regular_customers.find({"status": "active"}, {"_id": 0}).to_list(1000)
    
    # Parse the date
    delivery_date = dt.strptime(date, "%Y-%m-%d")
    day_of_week = delivery_date.weekday()  # 0=Monday, 6=Sunday
    day_of_month = delivery_date.day
    
    deliveries_created = 0
    skipped_frequency = 0
    
    for customer in customers:
        # Check if delivery already exists for this date
        existing = await db.daily_deliveries.find_one({
            "customer_id": customer["id"],
            "date": date
        })
        if existing:
            continue
        
        # Check delivery frequency
        frequency = customer.get("delivery_frequency", "daily")
        
        if frequency == "alternate":
            # Deliver on odd days (1, 3, 5, 7...) 
            if day_of_month % 2 == 0:
                skipped_frequency += 1
                continue
        elif frequency == "weekly":
            # Deliver only on Sundays (weekday 6)
            if day_of_week != 6:
                skipped_frequency += 1
                continue
        
        # Calculate total amount for all products
        total_amt = (
            customer.get("buffalo_qty", 0) * customer.get("buffalo_price", 100) +
            customer.get("cow_qty", 0) * customer.get("cow_price", 100) +
            customer.get("curd_qty", 0) * customer.get("curd_price", 120) +
            customer.get("vijaya_toned_qty", 0) * customer.get("vijaya_toned_price", 60) +
            customer.get("vijaya_standard_qty", 0) * customer.get("vijaya_standard_price", 64) +
            customer.get("vijaya_gold_qty", 0) * customer.get("vijaya_gold_price", 78)
        )
        
        # Skip if no products ordered
        if total_amt == 0:
            continue
        
        delivery = DailyDelivery(
            customer_id=customer["id"],
            customer_name=customer["name"],
            buffalo_qty=customer.get("buffalo_qty", 0),
            cow_qty=customer.get("cow_qty", 0),
            curd_qty=customer.get("curd_qty", 0),
            vijaya_toned_qty=customer.get("vijaya_toned_qty", 0),
            vijaya_standard_qty=customer.get("vijaya_standard_qty", 0),
            vijaya_gold_qty=customer.get("vijaya_gold_qty", 0),
            total_amount=total_amt,
            date=date,
            delivery_time=customer.get("delivery_time", "morning"),
            status="delivered"
        )
        await db.daily_deliveries.insert_one(delivery.model_dump())
        deliveries_created += 1
    
    return {
        "message": f"Marked {deliveries_created} deliveries for {date}" + (f" ({skipped_frequency} skipped due to frequency)" if skipped_frequency > 0 else ""),
        "count": deliveries_created,
        "skipped": skipped_frequency
    }

@api_router.post("/daily-deliveries")
async def create_daily_delivery(
    delivery_data: DailyDeliveryCreate,
    current_user: dict = Depends(get_current_user)
):
    customer = await db.regular_customers.find_one({"id": delivery_data.customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Check if delivery already exists
    existing = await db.daily_deliveries.find_one({
        "customer_id": delivery_data.customer_id,
        "date": delivery_data.date
    })
    if existing:
        raise HTTPException(status_code=400, detail="Delivery already exists for this date")
    
    # Calculate total amount
    total_amt = (
        delivery_data.buffalo_qty * customer.get("buffalo_price", 100) +
        delivery_data.cow_qty * customer.get("cow_price", 100) +
        delivery_data.curd_qty * customer.get("curd_price", 120) +
        delivery_data.vijaya_toned_qty * customer.get("vijaya_toned_price", 60) +
        delivery_data.vijaya_standard_qty * customer.get("vijaya_standard_price", 64) +
        delivery_data.vijaya_gold_qty * customer.get("vijaya_gold_price", 78)
    )
    
    delivery = DailyDelivery(
        customer_id=customer["id"],
        customer_name=customer["name"],
        buffalo_qty=delivery_data.buffalo_qty,
        cow_qty=delivery_data.cow_qty,
        curd_qty=delivery_data.curd_qty,
        vijaya_toned_qty=delivery_data.vijaya_toned_qty,
        vijaya_standard_qty=delivery_data.vijaya_standard_qty,
        vijaya_gold_qty=delivery_data.vijaya_gold_qty,
        total_amount=total_amt,
        date=delivery_data.date,
        delivery_time=customer.get("delivery_time", "morning"),
        notes=delivery_data.notes
    )
    await db.daily_deliveries.insert_one(delivery.model_dump())
    return {k: v for k, v in delivery.model_dump().items() if k != '_id'}

@api_router.put("/daily-deliveries/{delivery_id}/status")
async def update_delivery_status(
    delivery_id: str,
    status: str,
    current_user: dict = Depends(get_current_user)
):
    valid_statuses = ["delivered", "missed", "paused"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.daily_deliveries.update_one(
        {"id": delivery_id},
        {"$set": {"status": status}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Delivery not found")
    return {"message": f"Delivery status updated to {status}"}

@api_router.delete("/daily-deliveries/{delivery_id}")
async def delete_daily_delivery(
    delivery_id: str,
    current_user: dict = Depends(get_current_user)
):
    result = await db.daily_deliveries.delete_one({"id": delivery_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Delivery not found")
    return {"message": "Delivery deleted successfully"}

# Monthly Bills
@api_router.get("/monthly-bills")
async def get_monthly_bills(
    month: Optional[str] = None,
    customer_id: Optional[str] = None,
    payment_status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if month:
        query["month"] = month
    if customer_id:
        query["customer_id"] = customer_id
    if payment_status:
        query["payment_status"] = payment_status
    bills = await db.monthly_bills.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return bills

@api_router.post("/monthly-bills/generate")
async def generate_monthly_bills(
    month: str,
    current_user: dict = Depends(get_current_user)
):
    """Generate monthly bills for all customers based on their deliveries"""
    # Get all deliveries for the month
    start_date = f"{month}-01"
    if month.endswith("01") or month.endswith("03") or month.endswith("05") or month.endswith("07") or month.endswith("08") or month.endswith("10") or month.endswith("12"):
        end_date = f"{month}-31"
    elif month.endswith("02"):
        end_date = f"{month}-29"
    else:
        end_date = f"{month}-30"
    
    customers = await db.regular_customers.find({}, {"_id": 0}).to_list(1000)
    bills_created = 0
    
    for customer in customers:
        # Check if bill already exists
        existing_bill = await db.monthly_bills.find_one({
            "customer_id": customer["id"],
            "month": month
        })
        if existing_bill:
            continue
        
        # Get deliveries for this customer in this month
        deliveries = await db.daily_deliveries.find({
            "customer_id": customer["id"],
            "date": {"$gte": start_date, "$lte": end_date},
            "status": "delivered"
        }, {"_id": 0}).to_list(100)
        
        if not deliveries:
            continue
        
        # Calculate totals for each product
        buffalo_total = sum(d.get("buffalo_qty", 0) for d in deliveries)
        cow_total = sum(d.get("cow_qty", 0) for d in deliveries)
        curd_total = sum(d.get("curd_qty", 0) for d in deliveries)
        vijaya_toned_total = sum(d.get("vijaya_toned_qty", 0) for d in deliveries)
        vijaya_standard_total = sum(d.get("vijaya_standard_qty", 0) for d in deliveries)
        vijaya_gold_total = sum(d.get("vijaya_gold_qty", 0) for d in deliveries)
        total_amount = sum(d.get("total_amount", 0) for d in deliveries)
        
        # Check advance balance
        advance_used = min(customer.get("advance_balance", 0), total_amount)
        final_amount = total_amount - advance_used
        
        bill = MonthlyBill(
            customer_id=customer["id"],
            customer_name=customer["name"],
            month=month,
            total_deliveries=len(deliveries),
            buffalo_total=buffalo_total,
            cow_total=cow_total,
            curd_total=curd_total,
            vijaya_toned_total=vijaya_toned_total,
            vijaya_standard_total=vijaya_standard_total,
            vijaya_gold_total=vijaya_gold_total,
            total_amount=total_amount,
            advance_used=advance_used,
            final_amount=final_amount,
            payment_status="pending" if final_amount > 0 else "paid"
        )
        await db.monthly_bills.insert_one(bill.model_dump())
        
        # Deduct advance if used
        if advance_used > 0:
            await db.regular_customers.update_one(
                {"id": customer["id"]},
                {"$inc": {"advance_balance": -advance_used}}
            )
        
        bills_created += 1
    
    return {"message": f"Generated {bills_created} bills for {month}", "count": bills_created}

@api_router.get("/monthly-bills/{bill_id}")
async def get_monthly_bill(
    bill_id: str,
    current_user: dict = Depends(get_current_user)
):
    bill = await db.monthly_bills.find_one({"id": bill_id}, {"_id": 0})
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    
    # Get deliveries for this bill
    customer = await db.regular_customers.find_one({"id": bill["customer_id"]}, {"_id": 0})
    start_date = f"{bill['month']}-01"
    end_date = f"{bill['month']}-31"
    deliveries = await db.daily_deliveries.find({
        "customer_id": bill["customer_id"],
        "date": {"$gte": start_date, "$lte": end_date}
    }, {"_id": 0}).sort("date", 1).to_list(100)
    
    return {**bill, "customer": customer, "deliveries": deliveries}

# Payments
@api_router.post("/payments")
async def record_payment(
    payment_data: PaymentCreate,
    current_user: dict = Depends(get_current_user)
):
    customer = await db.regular_customers.find_one({"id": payment_data.customer_id}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    if payment_data.payment_type == "advance":
        # Add to advance balance
        await db.regular_customers.update_one(
            {"id": payment_data.customer_id},
            {"$inc": {"advance_balance": payment_data.amount}}
        )
        return {"message": f"Added ₹{payment_data.amount} to advance balance"}
    
    elif payment_data.payment_type == "monthly" and payment_data.month:
        # Update monthly bill
        bill = await db.monthly_bills.find_one({
            "customer_id": payment_data.customer_id,
            "month": payment_data.month
        })
        if not bill:
            raise HTTPException(status_code=404, detail="Bill not found for this month")
        
        new_amount_paid = bill.get("amount_paid", 0) + payment_data.amount
        new_status = "paid" if new_amount_paid >= bill["final_amount"] else "partial"
        
        await db.monthly_bills.update_one(
            {"id": bill["id"]},
            {"$set": {
                "amount_paid": new_amount_paid,
                "payment_status": new_status,
                "payment_date": datetime.now(timezone.utc).strftime("%Y-%m-%d")
            }}
        )
        return {"message": f"Payment of ₹{payment_data.amount} recorded for {payment_data.month}"}
    
    raise HTTPException(status_code=400, detail="Invalid payment type or missing month for monthly payment")

# ============== CUSTOMER ORDERS (Admin View) ==============

@api_router.get("/customer-orders")
async def get_customer_orders(
    status: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if status:
        query["order_status"] = status
    
    orders = await db.customer_orders.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return orders

@api_router.put("/customer-orders/{order_id}/status")
async def update_order_status(
    order_id: str,
    status: str,
    current_user: dict = Depends(get_current_user)
):
    valid_statuses = ["placed", "confirmed", "preparing", "out_for_delivery", "delivered", "cancelled"]
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {valid_statuses}")
    
    result = await db.customer_orders.update_one(
        {"id": order_id},
        {"$set": {"order_status": status}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Order not found")
    return {"message": f"Order status updated to {status}"}

# ============== NOTIFICATIONS (Admin) ==============

@api_router.get("/notifications")
async def get_notifications(
    unread_only: bool = False,
    current_user: dict = Depends(get_current_user)
):
    query = {}
    if unread_only:
        query["read"] = False
    
    notifications = await db.notifications.find(query, {"_id": 0}).sort("created_at", -1).to_list(100)
    return notifications

@api_router.put("/notifications/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user)
):
    await db.notifications.update_one(
        {"id": notification_id},
        {"$set": {"read": True}}
    )
    return {"message": "Notification marked as read"}

@api_router.get("/notifications/unread-count")
async def get_unread_count(current_user: dict = Depends(get_current_user)):
    count = await db.notifications.count_documents({"read": False})
    return {"count": count}

# ==========================================
# CUSTOMER SHOP API ROUTES
# ==========================================

# Customer Auth
@shop_router.post("/auth/register", response_model=CustomerTokenResponse)
async def customer_register(customer_data: CustomerCreate):
    existing = await db.customers.find_one({"email": customer_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    customer = Customer(
        name=customer_data.name,
        email=customer_data.email,
        phone=customer_data.phone
    )
    customer_dict = customer.model_dump()
    customer_dict['password_hash'] = hash_password(customer_data.password)
    customer_dict['created_at'] = customer_dict['created_at'].isoformat()
    
    await db.customers.insert_one(customer_dict)
    
    token = create_access_token(customer.id, customer.email, "customer")
    return CustomerTokenResponse(access_token=token, customer=customer)

@shop_router.post("/auth/login", response_model=CustomerTokenResponse)
async def customer_login(credentials: UserLogin):
    customer = await db.customers.find_one({"email": credentials.email}, {"_id": 0})
    if not customer or not verify_password(credentials.password, customer.get('password_hash', '')):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token(customer['id'], customer['email'], "customer")
    customer_obj = Customer(
        id=customer['id'],
        name=customer['name'],
        email=customer['email'],
        phone=customer['phone']
    )
    return CustomerTokenResponse(access_token=token, customer=customer_obj)

@shop_router.get("/auth/me")
async def get_customer_profile(current_customer: dict = Depends(get_current_customer)):
    return Customer(**current_customer)

# Products (Public)
@shop_router.get("/products")
async def shop_get_products(category: Optional[str] = None):
    query = {"stock_quantity": {"$gt": 0}}
    if category:
        query["category"] = category
    
    products = await db.products.find(query, {"_id": 0, "cost_price": 0}).to_list(1000)
    return products

@shop_router.get("/products/{product_id}")
async def shop_get_product(product_id: str):
    product = await db.products.find_one(
        {"id": product_id, "stock_quantity": {"$gt": 0}},
        {"_id": 0, "cost_price": 0}
    )
    if not product:
        raise HTTPException(status_code=404, detail="Product not found or out of stock")
    return product

@shop_router.get("/categories")
async def shop_get_categories():
    products = await db.products.find({}, {"category": 1, "_id": 0}).to_list(1000)
    categories = list(set(p['category'] for p in products))
    return categories

# Addresses
@shop_router.get("/addresses")
async def get_addresses(current_customer: dict = Depends(get_current_customer)):
    addresses = await db.addresses.find(
        {"customer_id": current_customer['id']},
        {"_id": 0}
    ).to_list(100)
    return addresses

@shop_router.post("/addresses")
async def create_address(address_data: AddressCreate, current_customer: dict = Depends(get_current_customer)):
    address = Address(
        **address_data.model_dump(),
        customer_id=current_customer['id']
    )
    
    # If this is default, unset other defaults
    if address_data.is_default:
        await db.addresses.update_many(
            {"customer_id": current_customer['id']},
            {"$set": {"is_default": False}}
        )
    
    address_dict = address.model_dump()
    await db.addresses.insert_one(address_dict)
    # Return without MongoDB _id
    del_keys = [k for k in address_dict if k == '_id']
    for k in del_keys:
        del address_dict[k]
    return address_dict

@shop_router.put("/addresses/{address_id}")
async def update_address(
    address_id: str,
    address_data: AddressCreate,
    current_customer: dict = Depends(get_current_customer)
):
    if address_data.is_default:
        await db.addresses.update_many(
            {"customer_id": current_customer['id']},
            {"$set": {"is_default": False}}
        )
    
    result = await db.addresses.update_one(
        {"id": address_id, "customer_id": current_customer['id']},
        {"$set": address_data.model_dump()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Address not found")
    return {"message": "Address updated"}

@shop_router.delete("/addresses/{address_id}")
async def delete_address(address_id: str, current_customer: dict = Depends(get_current_customer)):
    result = await db.addresses.delete_one(
        {"id": address_id, "customer_id": current_customer['id']}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Address not found")
    return {"message": "Address deleted"}

# Cart
@shop_router.get("/cart")
async def get_cart(current_customer: dict = Depends(get_current_customer)):
    cart = await db.carts.find_one(
        {"customer_id": current_customer['id']},
        {"_id": 0}
    )
    if not cart:
        return {"items": [], "total": 0}
    
    total = sum(item['price'] * item['quantity'] for item in cart.get('items', []))
    return {**cart, "total": total}

@shop_router.post("/cart/add")
async def add_to_cart(
    product_id: str,
    quantity: float = 1,
    current_customer: dict = Depends(get_current_customer)
):
    product = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    if product['stock_quantity'] < quantity:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    
    cart = await db.carts.find_one({"customer_id": current_customer['id']})
    
    cart_item = CartItem(
        product_id=product_id,
        product_name=product['name'],
        quantity=quantity,
        price=product['price'],
        image_url=product.get('image_url')
    )
    
    if cart:
        # Check if item already in cart
        existing_index = None
        for i, item in enumerate(cart.get('items', [])):
            if item['product_id'] == product_id:
                existing_index = i
                break
        
        if existing_index is not None:
            cart['items'][existing_index]['quantity'] += quantity
            await db.carts.update_one(
                {"customer_id": current_customer['id']},
                {"$set": {"items": cart['items'], "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
        else:
            await db.carts.update_one(
                {"customer_id": current_customer['id']},
                {
                    "$push": {"items": cart_item.model_dump()},
                    "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}
                }
            )
    else:
        new_cart = Cart(
            customer_id=current_customer['id'],
            items=[cart_item]
        )
        cart_dict = new_cart.model_dump()
        cart_dict['updated_at'] = cart_dict['updated_at'].isoformat()
        await db.carts.insert_one(cart_dict)
    
    return {"message": "Item added to cart"}

@shop_router.put("/cart/update")
async def update_cart_item(
    product_id: str,
    quantity: float,
    current_customer: dict = Depends(get_current_customer)
):
    if quantity <= 0:
        # Remove item
        await db.carts.update_one(
            {"customer_id": current_customer['id']},
            {"$pull": {"items": {"product_id": product_id}}}
        )
    else:
        product = await db.products.find_one({"id": product_id}, {"_id": 0})
        if product and product['stock_quantity'] < quantity:
            raise HTTPException(status_code=400, detail="Insufficient stock")
        
        await db.carts.update_one(
            {"customer_id": current_customer['id'], "items.product_id": product_id},
            {"$set": {"items.$.quantity": quantity, "updated_at": datetime.now(timezone.utc).isoformat()}}
        )
    
    return {"message": "Cart updated"}

@shop_router.delete("/cart/clear")
async def clear_cart(current_customer: dict = Depends(get_current_customer)):
    await db.carts.update_one(
        {"customer_id": current_customer['id']},
        {"$set": {"items": [], "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"message": "Cart cleared"}

# Orders
@shop_router.post("/orders/create")
async def create_order(
    order_data: CustomerOrderCreate,
    current_customer: dict = Depends(get_current_customer)
):
    # Get cart
    cart = await db.carts.find_one({"customer_id": current_customer['id']}, {"_id": 0})
    if not cart or not cart.get('items'):
        raise HTTPException(status_code=400, detail="Cart is empty")
    
    # Get address
    address = await db.addresses.find_one(
        {"id": order_data.address_id, "customer_id": current_customer['id']},
        {"_id": 0}
    )
    if not address:
        raise HTTPException(status_code=404, detail="Address not found")
    
    # Verify stock and calculate total
    subtotal = 0
    for item in cart['items']:
        product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
        if not product or product['stock_quantity'] < item['quantity']:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for {item['product_name']}"
            )
        subtotal += item['price'] * item['quantity']
    
    # Minimum order ₹100
    if subtotal < 100:
        raise HTTPException(status_code=400, detail="Minimum order amount is ₹100")
    
    # Calculate delivery fee based on location
    # Local (Hyderabad area within 2-3 km): ₹15
    # Out of city: Weight-based (₹100 per kg for heavy items like ghee)
    city = address.get('city', '').lower()
    pincode = address.get('pincode', '')
    
    # Hyderabad area pincodes and cities
    local_cities = ['hyderabad', 'secunderabad', 'rangareddy', 'medchal', 'shamshabad', 'kukatpally', 'gachibowli', 'madhapur', 'kondapur', 'miyapur', 'ameerpet', 'begumpet', 'jubilee hills', 'banjara hills', 'hitech city']
    hyderabad_pincodes = ['500', '501', '502', '503']  # Hyderabad area pincode prefixes
    
    is_local = any(local in city for local in local_cities) or any(pincode.startswith(prefix) for prefix in hyderabad_pincodes)
    
    if is_local:
        delivery_charge = 15  # Local delivery ₹15
    else:
        # Out of city - calculate based on weight (₹100 per kg)
        total_weight = 0
        for item in cart['items']:
            product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
            if product:
                # Estimate weight: 1 unit = 1 kg for ghee/paneer, 1L for milk
                if product['category'] in ['Ghee', 'Paneer', 'Dairy']:
                    total_weight += item['quantity'] * 1  # 1 kg per unit
                else:
                    total_weight += item['quantity'] * 0.5  # 0.5 kg for milk/curd etc
        
        delivery_charge = max(100, int(total_weight * 100))  # Minimum ₹100, ₹100 per kg
    
    total_amount = subtotal + delivery_charge
    
    order = CustomerOrder(
        order_number=generate_order_number(),
        customer_id=current_customer['id'],
        customer_name=current_customer['name'],
        customer_email=current_customer['email'],
        customer_phone=current_customer['phone'],
        items=cart['items'],
        subtotal=subtotal,
        delivery_charge=delivery_charge,
        total_amount=total_amount,
        address=address,
        payment_method=order_data.payment_method,
        payment_status="pending" if order_data.payment_method == "razorpay" else "cod",
        notes=order_data.notes
    )
    
    # If Razorpay, create order
    if order_data.payment_method == "razorpay":
        try:
            razorpay_order = razorpay_client.order.create({
                "amount": int(total_amount * 100),  # Amount in paise
                "currency": "INR",
                "receipt": order.order_number,
                "notes": {
                    "customer_id": current_customer['id'],
                    "customer_email": current_customer['email']
                }
            })
            order.razorpay_order_id = razorpay_order['id']
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to create payment order: {str(e)}")
    
    order_dict = order.model_dump()
    order_dict['created_at'] = order_dict['created_at'].isoformat()
    
    await db.customer_orders.insert_one(order_dict)
    
    # Remove MongoDB _id from response
    order_dict.pop('_id', None)
    
    # If COD, deduct stock immediately and send notification
    if order_data.payment_method == "cod":
        await process_order_stock(cart['items'])
        await db.carts.update_one(
            {"customer_id": current_customer['id']},
            {"$set": {"items": []}}
        )
        # Send order notification
        await send_order_notification_email(order_dict)
    
    return {
        "order": order_dict,
        "razorpay_key": os.environ.get('RAZORPAY_KEY_ID') if order_data.payment_method == "razorpay" else None,
        "whatsapp_link": generate_whatsapp_link(order_dict) if order_data.payment_method == "cod" else None
    }

async def process_order_stock(items):
    """Deduct stock and create sale record"""
    sale_items = []
    total_amount = 0
    total_profit = 0
    
    for item in items:
        product = await db.products.find_one({"id": item['product_id']}, {"_id": 0})
        if product:
            # Deduct stock
            new_stock = product['stock_quantity'] - item['quantity']
            await db.products.update_one(
                {"id": item['product_id']},
                {"$set": {"stock_quantity": new_stock, "updated_at": datetime.now(timezone.utc).isoformat()}}
            )
            
            # Check low stock
            if new_stock <= product['low_stock_threshold']:
                await check_and_create_low_stock_alert({**product, 'stock_quantity': new_stock})
            
            # Create sale item
            item_total = item['quantity'] * item['price']
            item_profit = (item['price'] - product['cost_price']) * item['quantity']
            
            sale_items.append(SaleItem(
                product_id=item['product_id'],
                product_name=item['product_name'],
                quantity=item['quantity'],
                unit_price=item['price'],
                cost_price=product['cost_price'],
                total_price=item_total,
                profit=item_profit
            ))
            
            total_amount += item_total
            total_profit += item_profit
    
    # Create sale record
    sale = Sale(
        items=sale_items,
        total_amount=total_amount,
        total_profit=total_profit,
        source="shop"
    )
    sale_dict = sale.model_dump()
    sale_dict['created_at'] = sale_dict['created_at'].isoformat()
    await db.sales.insert_one(sale_dict)

@shop_router.post("/orders/verify-payment")
async def verify_payment(
    razorpay_order_id: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    current_customer: dict = Depends(get_current_customer)
):
    # Verify signature
    try:
        razorpay_client.utility.verify_payment_signature({
            'razorpay_order_id': razorpay_order_id,
            'razorpay_payment_id': razorpay_payment_id,
            'razorpay_signature': razorpay_signature
        })
    except Exception:
        raise HTTPException(status_code=400, detail="Payment verification failed")
    
    # Update order
    order = await db.customer_orders.find_one(
        {"razorpay_order_id": razorpay_order_id},
        {"_id": 0}
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    
    await db.customer_orders.update_one(
        {"razorpay_order_id": razorpay_order_id},
        {
            "$set": {
                "payment_status": "paid",
                "razorpay_payment_id": razorpay_payment_id,
                "order_status": "confirmed"
            }
        }
    )
    
    # Process stock
    await process_order_stock(order['items'])
    
    # Clear cart
    await db.carts.update_one(
        {"customer_id": current_customer['id']},
        {"$set": {"items": []}}
    )
    
    # Send order notification after successful payment
    await send_order_notification_email(order)
    
    return {"message": "Payment verified successfully", "order_id": order['id'], "whatsapp_link": generate_whatsapp_link(order)}

@shop_router.get("/orders")
async def get_customer_orders(current_customer: dict = Depends(get_current_customer)):
    orders = await db.customer_orders.find(
        {"customer_id": current_customer['id']},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    return orders

@shop_router.get("/orders/{order_id}")
async def get_order_detail(order_id: str, current_customer: dict = Depends(get_current_customer)):
    order = await db.customer_orders.find_one(
        {"id": order_id, "customer_id": current_customer['id']},
        {"_id": 0}
    )
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

# Subscriptions
@shop_router.get("/subscriptions")
async def get_subscriptions(current_customer: dict = Depends(get_current_customer)):
    subscriptions = await db.subscriptions.find(
        {"customer_id": current_customer['id']},
        {"_id": 0}
    ).to_list(100)
    return subscriptions

@shop_router.post("/subscriptions")
async def create_subscription(
    sub_data: SubscriptionPlanCreate,
    current_customer: dict = Depends(get_current_customer)
):
    product = await db.products.find_one({"id": sub_data.product_id}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    address = await db.addresses.find_one(
        {"id": sub_data.address_id, "customer_id": current_customer['id']},
        {"_id": 0}
    )
    if not address:
        raise HTTPException(status_code=404, detail="Address not found")
    
    subscription = SubscriptionPlan(
        customer_id=current_customer['id'],
        product_id=sub_data.product_id,
        product_name=product['name'],
        quantity=sub_data.quantity,
        price_per_unit=product['price'],
        frequency=sub_data.frequency,
        delivery_time=sub_data.delivery_time,
        address=address,
        start_date=sub_data.start_date,
        next_delivery=sub_data.start_date,
        payment_method=sub_data.payment_method
    )
    
    sub_dict = subscription.model_dump()
    sub_dict['created_at'] = sub_dict['created_at'].isoformat()
    
    await db.subscriptions.insert_one(sub_dict)
    return sub_dict

@shop_router.put("/subscriptions/{sub_id}/pause")
async def pause_subscription(sub_id: str, current_customer: dict = Depends(get_current_customer)):
    result = await db.subscriptions.update_one(
        {"id": sub_id, "customer_id": current_customer['id']},
        {"$set": {"status": "paused"}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    return {"message": "Subscription paused"}

@shop_router.put("/subscriptions/{sub_id}/resume")
async def resume_subscription(sub_id: str, current_customer: dict = Depends(get_current_customer)):
    result = await db.subscriptions.update_one(
        {"id": sub_id, "customer_id": current_customer['id']},
        {"$set": {"status": "active"}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    return {"message": "Subscription resumed"}

@shop_router.put("/subscriptions/{sub_id}/cancel")
async def cancel_subscription(sub_id: str, current_customer: dict = Depends(get_current_customer)):
    result = await db.subscriptions.update_one(
        {"id": sub_id, "customer_id": current_customer['id']},
        {"$set": {"status": "cancelled"}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    return {"message": "Subscription cancelled"}

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Freshwala Inventory Management System API"}

@shop_router.get("/")
async def shop_root():
    return {"message": "Freshwala Dairy Shop API"}

# Include routers
app.include_router(api_router)
app.include_router(shop_router)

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
