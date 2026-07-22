import os
import datetime
import io
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Dict, Any
from google import genai
from google.genai import types
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

# Load environment variables securely from .env
from dotenv import load_dotenv
load_dotenv()

# Local application imports
from app.database import get_db, engine, Base
from app.models import PlayerProfile
from sqlalchemy.orm import Session

# PRODUCTION FIX: create tables on import. This matters most on serverless
# (Vercel): with no DATABASE_URL set, database.py falls back to a SQLite
# file under /tmp, which is wiped on every cold start — so the schema has
# to be (re)created each time the process boots, not just once ever.
# create_all() is a no-op for tables that already exist, so this is safe
# to run on every cold start and on a persistent Postgres DATABASE_URL too.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="SLB Badminton Engine API")

# Configure Cross-Origin Resource Sharing (CORS) so React can communicate with FastAPI smoothly.
# PRODUCTION FIX: allow_credentials=True together with allow_origins=["*"] is an
# invalid combination per the CORS spec — browsers will silently refuse to attach
# credentials to a wildcard-origin response. Nothing in this API relies on cookies
# or credentialed requests (the frontend uses plain fetch with no `credentials`
# option), so allow_credentials is set to False to match what's actually used and
# keep the wildcard origin working for Vercel preview-deployment URLs.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Gemini Client cleanly (prevents crashes if key is initially absent)
client = None
if os.getenv("GEMINI_API_KEY"):
    try:
        client = genai.Client()
    except Exception:
        client = None

# --- PYDANTIC SCHEMAS ---
class MatrixEvaluation(BaseModel):
    player_name: str
    attack: int
    net_play: int
    defense: int
    pace_drive: int
    tactical_iq: int

class PlayerSessionTime(BaseModel):
    name: str
    minutes_played: float

class BillCalculationRequest(BaseModel):
    players: List[PlayerSessionTime]
    court_hours: float
    num_courts: int
    price_per_hour: float
    price_per_shuttle: float
    shuttles_used: int

class ScoreSubmission(BaseModel):
    player_name: str
    points_scored: int
    is_winner: bool

class ScoreboardEdit(BaseModel):
    wins: int
    points: int

# --- CORE INTEGRATED API ROUTES ---

@app.get("/api/health")
async def health_check():
    """Cheap endpoint for confirming the frontend can actually reach this
    backend, independent of the database or Gemini being configured."""
    return {
        "status": "ok",
        "gemini_configured": client is not None,
    }

@app.post("/api/coaching/evaluate")
async def evaluate_player(payload: MatrixEvaluation, db: Session = Depends(get_db)):
    if not client:
        raise HTTPException(status_code=500, detail="Gemini SDK failed to initialize. Please check your GEMINI_API_KEY environment variable.")

    player = db.query(PlayerProfile).filter(PlayerProfile.name == payload.player_name).first()
    if not player:
        player = PlayerProfile(name=payload.player_name)
        db.add(player)

    player.attack = payload.attack
    player.net_play = payload.net_play
    player.defense = payload.defense
    player.pace_drive = payload.pace_drive
    player.tactical_iq = payload.tactical_iq

    # PRODUCTION FIX: Avoid using deprecated utcnow() which lacks zone indicators
    player.updated_at = datetime.datetime.now(datetime.timezone.utc)

    prompt = f"""
    Analyze this badminton player profile for Sunday League Badminton (SLB) club:
    - Player: {payload.player_name}
    - Attack: {payload.attack}/10 | Net Play: {payload.net_play}/10 | Defense: {payload.defense}/10 | Pace & Drive: {payload.pace_drive}/10 | Tactical IQ: {payload.tactical_iq}/10

    Use your Google Search capabilities to cross-reference modern BWF coaching templates, structural tactical guidelines, and specific playstyles.
    Provide an output containing:
    1. Tactical Playstyle classification (e.g., Backcourt Smasher, Front-court Creator, Defensive Wall).
    2. Concrete coaching improvements based on their weakest metric.
    3. The ideal characteristics of a complementary doubles partner that matches best with their current matrix configuration to create a balanced pairing.
    """

    try:
        response = client.models.generate_content(
            model='gemini-3.5-flash',
            contents=prompt,
            config=types.GenerateContentConfig(
                tools=[types.Tool(google_search=types.GoogleSearch())],
                temperature=0.7
            )
        )

        ai_analysis = response.text
        player.gemini_insights = {"analysis": ai_analysis}
        db.commit()

        return {"status": "success", "player": player.name, "insights": ai_analysis}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/billing/calculate-and-pdf")
async def calculate_bill(data: BillCalculationRequest):
    total_court_cost = data.court_hours * data.num_courts * data.price_per_hour
    total_shuttle_cost = data.price_per_shuttle * data.shuttles_used
    total_cost = total_court_cost + total_shuttle_cost

    total_club_minutes = sum(p.minutes_played for p in data.players)

    player_breakdown = []
    for p in data.players:
        weight = p.minutes_played / total_club_minutes if total_club_minutes > 0 else 0
        share = weight * total_cost
        player_breakdown.append({"name": p.name, "share": round(share, 2), "mins": p.minutes_played})

    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)

    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(50, 750, "SUNDAY LEAGUE BADMINTON (SLB) - BILL AUDIT INVOICE")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(50, 735, "Generated securely via the SLB Club Operational Portal Engine")
    pdf.line(50, 720, 560, 720)

    pdf.drawString(50, 690, f"Courts Booked: {data.num_courts}  |  Hours Per Court: {data.court_hours} hrs")
    pdf.drawString(50, 670, f"Shuttlecocks Disbursed: {data.shuttles_used} units")
    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(50, 640, f"TOTAL COMBINED CLUB FEES: RM {total_cost:.2f}")

    pdf.setFont("Helvetica", 11)
    pdf.drawString(50, 600, "Pro-Rated Individual Player Billing Breakdown Matrix:")
    y = 580
    for item in player_breakdown:
        pdf.drawString(60, y, f"• {item['name']} ({item['mins']} mins active session): RM {item['share']:.2f}")
        y -= 20

    pdf.showPage()
    pdf.save()
    buffer.seek(0)

    return Response(
        content=buffer.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=slb_invoice.pdf"}
    )

# --- GAME SCORE MANAGEMENT ---
# Two independent stores: SEASON_SCOREBOARD never resets; DAILY_SCOREBOARD is
# keyed by ISO date so results can be viewed one day at a time. Both are kept
# in sync on every submission. Editing/deleting acts on whichever scope the
# frontend is currently viewing, so a manual correction to "Today" doesn't
# silently also change the season total (and vice versa).
#
# NOTE ON PERSISTENCE: like the database fallback above, these are plain
# in-memory dicts. On Vercel's serverless Python runtime that means results
# can vanish between cold starts, same caveat as before — this fixes the
# season/daily split and editing, not durability. If you want these numbers
# to survive indefinitely, they should move into the same SQL database as
# PlayerProfile (a MatchResult table with a date column) rather than staying
# as process memory. Happy to draft that migration if you want it.
SEASON_SCOREBOARD: Dict[str, Dict[str, int]] = {}
DAILY_SCOREBOARD: Dict[str, Dict[str, Dict[str, int]]] = {}  # date -> player -> stats

def _today() -> str:
    return datetime.datetime.now(datetime.timezone.utc).date().isoformat()

def _bump(board: Dict[str, Dict[str, int]], name: str, points: int, is_winner: bool):
    entry = board.setdefault(name, {"wins": 0, "points": 0, "games_played": 0})
    entry["points"] += points
    entry["games_played"] += 1
    if is_winner:
        entry["wins"] += 1

@app.post("/api/games/submit-score")
async def submit_match_score(scores: List[ScoreSubmission]):
    today = _today()
    day_board = DAILY_SCOREBOARD.setdefault(today, {})
    for item in scores:
        _bump(SEASON_SCOREBOARD, item.player_name, item.points_scored, item.is_winner)
        _bump(day_board, item.player_name, item.points_scored, item.is_winner)
    return {"status": "success", "date": today, "season": SEASON_SCOREBOARD, "daily": day_board}

@app.get("/api/games/scoreboard")
async def get_scoreboard(scope: str = "season", date: str = None):
    if scope == "daily":
        target = date or _today()
        return {"scope": "daily", "date": target, "scoreboard": DAILY_SCOREBOARD.get(target, {})}
    return {"scope": "season", "scoreboard": SEASON_SCOREBOARD}

@app.patch("/api/games/scoreboard/{player_name}")
async def edit_scoreboard_entry(player_name: str, payload: ScoreboardEdit, scope: str = "season", date: str = None):
    if scope == "daily":
        board = DAILY_SCOREBOARD.setdefault(date or _today(), {})
    else:
        board = SEASON_SCOREBOARD
    if player_name not in board:
        raise HTTPException(status_code=404, detail="No record found for this player in this scope")
    games_played = board[player_name].get("games_played", 0)
    board[player_name] = {"wins": payload.wins, "points": payload.points, "games_played": games_played}
    return {"status": "success", "player": player_name, "record": board[player_name]}

@app.delete("/api/games/scoreboard/{player_name}")
async def delete_scoreboard_entry(player_name: str, scope: str = "all", date: str = None):
    removed = False
    if scope in ("season", "all") and SEASON_SCOREBOARD.pop(player_name, None) is not None:
        removed = True
    if scope in ("daily", "all"):
        dates = [date or _today()] if scope == "daily" else list(DAILY_SCOREBOARD.keys())
        for d in dates:
            if DAILY_SCOREBOARD.get(d, {}).pop(player_name, None) is not None:
                removed = True
    if not removed:
        raise HTTPException(status_code=404, detail="No record found to delete")
    return {"status": "success"}