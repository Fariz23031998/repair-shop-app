from fastapi import FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from typing import List
import sqlite3
from contextlib import contextmanager
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
import os
import logging
from logging.handlers import RotatingFileHandler

from print import print_label_from_text, word_max_length, start_space, api_url, port, host

from helper import split_text_with_hyphen, format_phone, set_url_to_frontend, write_log_file
from models import *

# pyinstaller command: pyinstaller --onefile --name=ControlAppliancesWeb main.py

START_SPACE_TEXT = start_space * " "

# Database configuration
DATABASE = "repair_shop.db"

set_url_to_frontend(api_url=api_url)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        RotatingFileHandler(
            'logs/app.log',
            maxBytes=10485760,  # 10MB
            backupCount=5
        ),
        logging.StreamHandler()  # Also print to console
    ]
)

logger = logging.getLogger(__name__)

app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Database context manager
@contextmanager
def get_db():
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()

# Initialize database
def init_db():
    with get_db() as conn:
        cursor = conn.cursor()
        
        # Create customers table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS customers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL
            )
        """)
        
        # Create items table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            )
        """)

        # ✅ NEW users table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            )
        """)
        
        # Create repairs table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS repairs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_id INTEGER,
                item_id INTEGER,
                problem TEXT,
                date TEXT,
                accepted_by TEXT, -- 👈 NEW COLUMN
                FOREIGN KEY(customer_id) REFERENCES customers(id),
                FOREIGN KEY(item_id) REFERENCES items(id)
            )
        """)
        
        conn.commit()

# Initialize database on startup
@app.on_event("startup")
async def startup_event():
    init_db()
    write_log_file("Database initialized successfully")
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) as cnt FROM users")
        if cursor.fetchone()["cnt"] == 0:
            cursor.executemany("INSERT INTO users (name) VALUES (?)", [
                ("Фариз",), ("Тимур",), ("Ахад", "Фируз")
            ])
            conn.commit()
            write_log_file("Default users added")

# Exception handler for all errors
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Global error: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error"}
    )

# Middleware to log all requests
@app.middleware("http")
async def log_requests(request: Request, call_next):
    logger.info(f"Request: {request.method} {request.url}")
    try:
        response = await call_next(request)
        logger.info(f"Response: {response.status_code}")
        return response
    except Exception as e:
        logger.error(f"Request failed: {e}", exc_info=True)
        raise

@app.get("/api/users")
def get_users():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM users ORDER BY name")
        users = cursor.fetchall()
        return [dict(row) for row in users]


@app.get("/api/customers", response_model=List[Customer])
def get_customers():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM customers ORDER BY name")
        customers = cursor.fetchall()
        return [dict(row) for row in customers]

@app.get("/api/items", response_model=List[Item])
def get_items():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM items ORDER BY name")
        items = cursor.fetchall()
        return [dict(row) for row in items]

@app.get("/api/repairs")
def get_repairs():
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                r.*, 
                c.name as customer_name, 
                c.phone as customer_phone, 
                i.name as item_name
            FROM repairs r
            JOIN customers c ON r.customer_id = c.id
            JOIN items i ON r.item_id = i.id
            ORDER BY r.date DESC
        """)

        repairs = cursor.fetchall()
        return [dict(row) for row in repairs]

@app.get("/api/repairs/customer/{customer_id}")
def get_customer_repairs(customer_id: int):
    """Get repairs for a specific customer (excluding transferred ones)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT 
                r.id, r.customer_id, r.item_id, r.problem, r.date, 
                r.accepted_by, r.is_transferred,
                c.name as customer_name, c.phone as customer_phone, 
                i.name as item_name
            FROM repairs r
            JOIN customers c ON r.customer_id = c.id
            JOIN items i ON r.item_id = i.id
            WHERE r.customer_id = ? 
              AND (r.is_transferred IS NULL OR r.is_transferred = 0)
            ORDER BY r.date DESC
        """, (customer_id,))
        repairs = cursor.fetchall()
        return [dict(row) for row in repairs]

@app.put("/api/repairs/{repair_id}/transfer")
def transfer_repair(repair_id: int):
    """Mark repair as transferred (Передал)"""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM repairs WHERE id = ?", (repair_id,))
        repair = cursor.fetchone()
        if not repair:
            raise HTTPException(status_code=404, detail="Repair not found")

        cursor.execute("UPDATE repairs SET is_transferred = 1 WHERE id = ?", (repair_id,))
        conn.commit()
        return {"success": True, "message": "Repair marked as transferred"}

@app.get("/api/repairs/transferred")
def get_transferred_repairs(search: str = ""):
    """Get all transferred repairs with optional search"""
    with get_db() as conn:
        cursor = conn.cursor()
        search_pattern = f"%{search}%"
        query = """
            SELECT r.*, c.name as customer_name, c.phone as customer_phone, i.name as item_name
            FROM repairs r
            JOIN customers c ON r.customer_id = c.id
            JOIN items i ON r.item_id = i.id
            WHERE r.is_transferred = 1
              AND (c.name LIKE ? OR c.phone LIKE ? OR i.name LIKE ? OR r.problem LIKE ?)
            ORDER BY r.date DESC
        """
        cursor.execute(query, (search_pattern, search_pattern, search_pattern, search_pattern))
        repairs = cursor.fetchall()
        return [dict(row) for row in repairs]

# Delete customer endpoint
@app.delete("/api/customers/{customer_id}")
def delete_customer(customer_id: int):
    """
    Delete a customer and all their repair items
    """
    with get_db() as conn:
        cursor = conn.cursor()

        try:
            # Check if customer exists
            cursor.execute("SELECT id FROM customers WHERE id = ?", (customer_id,))
            customer = cursor.fetchone()

            if not customer:
                raise HTTPException(status_code=404, detail="Customer not found")

            # Delete all repairs for this customer
            cursor.execute("DELETE FROM repairs WHERE customer_id = ?", (customer_id,))

            # Delete the customer
            cursor.execute("DELETE FROM customers WHERE id = ?", (customer_id,))

            conn.commit()

            return {
                "success": True,
                "message": "Customer and all their repairs deleted successfully"
            }

        except HTTPException:
            raise
        except Exception as e:
            conn.rollback()
            raise HTTPException(status_code=500, detail=str(e))


# Update customer endpoint
@app.put("/api/customers/{customer_id}")
def update_customer(customer_id: int, customer_update: dict):
    """
    Update a customer
    """
    with get_db() as conn:
        cursor = conn.cursor()

        try:
            # Check if customer exists
            cursor.execute("SELECT id FROM customers WHERE id = ?", (customer_id,))
            customer = cursor.fetchone()

            if not customer:
                raise HTTPException(status_code=404, detail="Customer not found")

            # Update customer
            cursor.execute(
                "UPDATE customers SET name = ?, phone = ? WHERE id = ?",
                (customer_update.get('name'), customer_update.get('phone'), customer_id)
            )

            conn.commit()

            return {
                "success": True,
                "message": "Customer updated successfully"
            }

        except HTTPException:
            raise
        except Exception as e:
            conn.rollback()
            raise HTTPException(status_code=500, detail=str(e))

from datetime import datetime
from fastapi import HTTPException

@app.post("/api/repairs")
def create_repair(repair: RepairCreate):
    """
    Create a new repair record, automatically creating customer/item if missing.
    """
    with get_db() as conn:
        cursor = conn.cursor()

        try:
            # Ensure required fields exist
            if not repair.customerName or not repair.problem or not repair.itemName:
                raise HTTPException(status_code=400, detail="Missing required repair fields")

            # 🔹 Normalize inputs (strip whitespace)
            customer_name = repair.customerName.strip()
            customer_phone = (repair.customerPhone or "").strip()
            item_name = repair.itemName.strip()
            accepted_by = (repair.acceptedBy or "").strip()

            # 🔹 Get or create customer
            if customer_phone:
                cursor.execute(
                    "SELECT id FROM customers WHERE name = ? AND phone = ?",
                    (customer_name, customer_phone)
                )
            else:
                cursor.execute(
                    "SELECT id FROM customers WHERE name = ?",
                    (customer_name,)
                )
            customer = cursor.fetchone()

            if customer:
                customer_id = customer["id"]
            else:
                cursor.execute(
                    "INSERT INTO customers (name, phone) VALUES (?, ?)",
                    (customer_name, customer_phone or "—")
                )
                customer_id = cursor.lastrowid

            # 🔹 Get or create item
            cursor.execute("SELECT id FROM items WHERE name = ?", (item_name,))
            item = cursor.fetchone()
            if item:
                item_id = item["id"]
            else:
                cursor.execute("INSERT INTO items (name) VALUES (?)", (item_name,))
                item_id = cursor.lastrowid

            # 🔹 Insert repair
            current_date = datetime.now().isoformat(timespec="seconds")
            cursor.execute(
                """
                INSERT INTO repairs (customer_id, item_id, problem, date, accepted_by, is_transferred)
                VALUES (?, ?, ?, ?, ?, 0)
                """,
                (customer_id, item_id, repair.problem.strip(), current_date, accepted_by)
            )

            conn.commit()
            repair_id = cursor.lastrowid

            return {
                "success": True,
                "id": repair_id,
                "message": "Repair created successfully"
            }

        except HTTPException:
            raise
        except Exception as e:
            conn.rollback()
            raise HTTPException(status_code=500, detail=f"Database error: {e}")



@app.delete("/api/repairs/{repair_id}")
def delete_repair(repair_id: int):
    """
    Delete a repair item by ID
    """
    with get_db() as conn:
        cursor = conn.cursor()

        try:
            # Check if repair exists
            cursor.execute("SELECT id FROM repairs WHERE id = ?", (repair_id,))
            repair = cursor.fetchone()

            if not repair:
                raise HTTPException(status_code=404, detail="Repair not found")

            # Delete the repair
            cursor.execute("DELETE FROM repairs WHERE id = ?", (repair_id,))
            conn.commit()

            return {
                "success": True,
                "message": "Repair deleted successfully"
            }

        except HTTPException:
            raise
        except Exception as e:
            conn.rollback()
            raise HTTPException(status_code=500, detail=str(e))


# Update repair endpoint
@app.put("/api/repairs/{repair_id}")
def update_repair(repair_id: int, repair_update: dict):
    """
    Update a repair item
    """
    with get_db() as conn:
        cursor = conn.cursor()

        try:
            # Check if repair exists
            cursor.execute("SELECT id FROM repairs WHERE id = ?", (repair_id,))
            repair = cursor.fetchone()

            if not repair:
                raise HTTPException(status_code=404, detail="Repair not found")

            # Get or create item if item name changed
            item_name = repair_update.get('itemName')
            accepted_by = repair_update.get('acceptedBy')

            if item_name:
                cursor.execute("SELECT id FROM items WHERE name = ?", (item_name,))
                item = cursor.fetchone()
                if item:
                    item_id = item['id']
                else:
                    cursor.execute("INSERT INTO items (name) VALUES (?)", (item_name,))
                    item_id = cursor.lastrowid

                cursor.execute(
                    "UPDATE repairs SET item_id = ?, problem = ?, accepted_by = ? WHERE id = ?",
                    (item_id, repair_update.get('problem'), accepted_by, repair_id)
                )
            else:
                cursor.execute(
                    "UPDATE repairs SET problem = ?, accepted_by = ? WHERE id = ?",
                    (repair_update.get('problem'), accepted_by, repair_id)
                )

            conn.commit()

            return {
                "success": True,
                "message": "Repair updated successfully"
            }

        except HTTPException:
            raise
        except Exception as e:
            conn.rollback()
            raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/print")
def print_label(print_req: PrintRequest):
    # Print the label
    label_text = f"""{START_SPACE_TEXT}{split_text_with_hyphen(print_req.customerName.upper(), length=word_max_length, start_space=START_SPACE_TEXT)}
{START_SPACE_TEXT}Тел: {format_phone(print_req.customerPhone)}
{START_SPACE_TEXT}Пр: {split_text_with_hyphen(print_req.problem, length=word_max_length, start_space=START_SPACE_TEXT)}
{START_SPACE_TEXT}Тх: {split_text_with_hyphen(print_req.itemName, length=word_max_length, start_space=START_SPACE_TEXT)}
{START_SPACE_TEXT}Дт: {print_req.date}"""

    print_status = True
    for i in range(print_req.copies):
        if not print_label_from_text(text=label_text):
            print_status = False

    if not print_status:
        raise HTTPException(status_code=500, detail="Printing Error")

    return {
        "success": True,
        "message": f"Printed {print_req.copies} label(s)"
    }


BUILD_DIR = "frontend"

# Serve /static assets
app.mount("/static", StaticFiles(directory=os.path.join(BUILD_DIR, "static")), name="static")

# Serve config.js explicitly
@app.get("/config.js")
async def get_config():
    config_path = os.path.join(BUILD_DIR, "config.js")
    if os.path.exists(config_path):
        return FileResponse(config_path, media_type="application/javascript")
    return {"error": "config.js not found"}

@app.get("/small-logo.png")
async def favicon():
    return FileResponse(os.path.join(BUILD_DIR, "small-logo.png"), media_type="image/png")

@app.get("/rofeev-logo.png")
async def apple_icon():
    return FileResponse(os.path.join(BUILD_DIR, "rofeev-logo.png"), media_type="image/png")

@app.get("/manifest.json")
async def manifest():
    return FileResponse(os.path.join(BUILD_DIR, "manifest.json"), media_type="application/json")

# SPA fallback
@app.get("/{full_path:path}")
async def serve_react_app(full_path: str):
    if full_path.startswith("api/"):
        return {"error": "Not found"}

    index_path = os.path.join(BUILD_DIR, "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"error": "Build not found"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=host, port=port)