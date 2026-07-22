import os
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# --- PRODUCTION FIX: Read database URL or fallback to Vercel's writeable /tmp cache directory ---
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    # If running on Vercel, utilize the /tmp buffer directory to bypass read-only restrictions
    if os.getenv("VERCEL") == "1":
        DATABASE_URL = "sqlite:////tmp/slb_local.db"
    else:
        DATABASE_URL = "sqlite:///./slb_local.db"

# Fix for SQLite threading constraints
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()