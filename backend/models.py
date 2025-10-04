from pydantic import BaseModel, Field, field_validator
from typing import Optional
from datetime import datetime

# Pydantic models
class Customer(BaseModel):
    id: Optional[int] = None
    name: str
    phone: str

class Item(BaseModel):
    id: Optional[int] = None
    name: str

class RepairCreate(BaseModel):
    customerName: str
    customerPhone: Optional[str] = None
    problem: str
    itemName: str
    acceptedBy: Optional[str] = None  # 👈 ADD THIS FIELD

class RepairResponse(BaseModel):
    id: int
    customer_id: int
    item_id: int
    problem: str
    date: str
    accepted_by: Optional[str] = None  # 👈 ADD THIS TOO
    is_transferred: Optional[int] = 0  # 👈 default = 0

class CustomerRepairResponse(BaseModel):
    id: int
    customer_id: int
    item_id: int
    problem: str
    date: str
    customer_name: str
    customer_phone: str
    item_name: str
    accepted_by: Optional[str] = None  # 👈 for “Принял”
    is_transferred: Optional[int] = 0

class PrintRequest(BaseModel):
    customerName: str
    customerPhone: str
    itemName: str
    problem: str
    date: str = Field(default_factory=lambda: datetime.now().strftime("%d.%m.%Y, %H:%M"))
    copies: int = 1

    @field_validator('date', mode='before')
    @classmethod
    def format_date(cls, v):
        # If date is provided in ISO format, convert it
        if isinstance(v, str) and 'T' in v:
            dt = datetime.fromisoformat(v)
            return dt.strftime("%d.%m.%Y, %H:%M")
        # If it's already in the correct format or None, return as is
        return v