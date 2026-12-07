from fastapi import APIRouter
from . import auth, users, medicines, stock, alerts, reorders, analytics, customers, orders, payments

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(medicines.router)
api_router.include_router(stock.router)
api_router.include_router(alerts.router)
api_router.include_router(reorders.router)
api_router.include_router(analytics.router)
api_router.include_router(customers.router)
api_router.include_router(orders.router)
api_router.include_router(payments.router)
