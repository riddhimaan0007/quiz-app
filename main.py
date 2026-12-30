import sqlite3
import csv
import io


from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from fastapi import File, UploadFile

app = FastAPI()
DB = "quiz.db"

SAMPLE_QUESTIONS = [
    ("Which is the largest animal in the world?",
     "Shark", "Blue whale", "Elephant", "Giraffe", "B"),
    ("Which is the largest desert in the world?",
     "Kalahari", "Gobi", "Sahara", "Antarctica", "D"),
    ("Which is the smallest continent in the world?",
     "Asia", "Australia", "Europe", "Africa", "B"),
    ("Which is the smallest country in the world?",
     "Vatican City", "Bhutan", "Nepal", "Sri Lanka", "A"),
]

def get_db():
    conn = sqlite3.connect(DB)
    conn.row_factory = sqlite3.Row
    return conn

def setup_db():
    conn = get_db()
    conn.execute("""CREATE TABLE IF NOT EXISTS questions (id INTEGER PRIMARY KEY, question TEXT, a TEXT, b TEXT, c TEXT, d TEXT, answer TEXT)""")
    if conn.execute("SELECT COUNT(*) FROM questions").fetchone()[0] == 0:
        conn.executemany(
            "INSERT INTO questions (question, a, b, c, d, answer)"
            "VALUES (?, ?, ?, ?, ?, ?)", SAMPLE_QUESTIONS)
    conn.commit()
    conn.close()

setup_db()

class Choice(BaseModel):
    id: int
    letter: str

@app.get("/questions")
def list_questions():
    conn = get_db()
    rows = conn.execute("SELECT id, question, a, b, c, d FROM questions ORDER BY RANDOM()").fetchall()
    conn.close()
    return [dict(row) for row in rows]

@app.post("/check")
def check(pick: Choice):
    conn = get_db()
    row = conn.execute("SELECT answer FROM questions WHERE id = ?", (pick.id,)).fetchone()
    conn.close()
    return {"correct": pick.letter == row["answer"], "answer": row["answer"]}

@app.post("/upload")
def upload(file: UploadFile = File(...)):
    try:
        text = file.file.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        return {"error": "Save the file as CSV UTF-8"}

    rows = []
    for row in csv.reader(io.StringIO(text)):
        row = [value.strip() for value in row]
        if len(row) == 6 and row[5].upper() in ("A", "B", "C", "D"):
            row[5] = row[5].upper()
            rows.append(row)
    if not rows:
        return {"error": "No valid questions found"}

    conn = get_db()
    conn.execute("DELETE FROM questions")
    conn.executemany(
        "INSERT INTO questions (question, a, b, c, d, answer) VALUES (?, ?, ?, ?, ?, ?)", rows)
    conn.commit()
    conn.close()
    return {"added": len(rows)}

def setup_scores():
    conn = get_db()
    conn.execute("""CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY, name TEXT, score INTEGER, total INTEGER,
        played_at TEXT DEFAULT CURRENT_TIMESTAMP)""")
    conn.commit()
    conn.close()

setup_scores()

class Result(BaseModel):
    name: str
    score: int
    total: int

@app.post("/score")
def save_score(result: Result):
    conn = get_db()
    conn.execute("INSERT INTO scores (name, score, total) VALUES (?, ?, ?)",
                 (result.name[:20], result.score, result.total))
    conn.commit()
    conn.close()
    return {"saved": True}

@app.get("/leaderboard")
def leaderboard():
    conn = get_db()
    rows = conn.execute("SELECT name, score, total FROM scores "
                        "ORDER BY score DESC, id LIMIT 5").fetchall()
    conn.close()
    return [dict(row) for row in rows]
    
    
app.mount("/", StaticFiles(directory="static", html=True), name="static")
