from sqlalchemy import Column, Integer, String, Float, JSON, ForeignKey, DateTime
import datetime

# PRODUCTION FIX: import the shared Base from database.py instead of calling
# declarative_base() again here. Two separate Base classes means SQLAlchemy
# tracks two separate sets of table metadata — Base.metadata.create_all()
# run against database.py's engine would never know PlayerProfile exists,
# so the table is never created and every query against it fails with
# "no such table: player_profiles" (or the Postgres equivalent).
from app.database import Base


class PlayerProfile(Base):
    __tablename__ = "player_profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True)
    role = Column(String, default="player")  # 'admin' or 'player'

    # The 5-Axis Coaching Matrix
    attack = Column(Integer, default=5)
    net_play = Column(Integer, default=5)
    defense = Column(Integer, default=5)
    pace_drive = Column(Integer, default=5)
    tactical_iq = Column(Integer, default=5)

    # Gemini insights cached here
    gemini_insights = Column(JSON, nullable=True)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.datetime.now(datetime.timezone.utc),
        onupdate=lambda: datetime.datetime.now(datetime.timezone.utc),
    )