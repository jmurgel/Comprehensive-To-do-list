"""Build js/data.js (Jordan's Fall 2026 coursework) from the syllabus schedules below.

Run from the repo root: python3 tools/make_data.py js/data.js
"""
import json
import random
import sys
from datetime import date, timedelta

START = date(2026, 8, 31)  # Monday of week 1 (classes start Tue Sep 1)
WEEKS = 16                 # week 16 = finals week, Dec 14-20
TODAY = date(2026, 12, 8)
# Built-in tasks in weeks before this one start checked off (Jordan asked for this on Dec 8).
DONE_BEFORE_WEEK = 15

COURSES = [
    ("bmis", "BMIS 235", "#ff3d8b", "Management Information Systems"),
    ("acct", "ACCT 260", "#12b5a5", "Principles of Accounting I"),
    ("mgmt", "MGMT 350", "#2f9bff", "Human Resource Management"),
    ("biol", "BIOL 104", "#ff7a1a", "Human Ecology"),
    ("lab", "BIOL 104L", "#f2b300", "Human Ecology Lab"),
    ("phil", "PHIL 201", "#3cb54a", "Philosophy of Human Nature"),
    ("club", "Activities", "#ff4d6d", "Meetings & clubs"),
]

tasks = []


def d(m, day):
    return date(2026, m, day)


def add(course, when, type_, title, notes="", priority="normal", week=None):
    tasks.append(dict(course=course, when=when, type=type_, title=title, notes=notes, priority=priority, week=week))


# ---------------- BMIS 235 (Tue/Thu) ----------------
for m, day, ch, topic in [
    (9, 3, 1, "The Role of Information Systems in Business"),
    (9, 8, 2, "Technology Foundations"),
    (9, 17, 3, "Networks, Connectivity, and Cloud Computing"),
    (9, 22, 4, "Managing Data and Business Analytics"),
    (10, 15, 5, "Automation in Business Processes"),
    (10, 27, 6, "Artificial Intelligence in Business"),
    (11, 3, 7, "Evaluating and Developing Technology Solutions"),
    (12, 1, 8, "Cybersecurity, Privacy, and Risk Management"),
    (12, 8, 9, "Strategy, Emerging Technologies, and Career Paths"),
]:
    add("bmis", d(m, day), "reading", f"Read Ch {ch}: {topic}")
    if ch >= 2:
        add("bmis", d(m, day), "quiz", f"Chapter {ch} quiz")
for m, day, name in [
    (9, 3, "CA-1"), (9, 10, "CA-2"), (9, 17, "CA-3"), (9, 24, "CA-4"), (9, 29, "CA-5"),
    (10, 15, "TA-1 (Visualization Lab)"), (10, 20, "TA-2a (Automation Prep)"), (10, 27, "TA-2b (Automation Lab)"),
    (11, 3, "CA-6"), (11, 10, "TA-3 (HTML-1)"), (11, 12, "TA-4 (HTML-2)"), (11, 17, "TA-5 (HTML-3)"),
    (11, 19, "TA-6 (HTML-4)"), (12, 1, "TA-7 (HTML-5)"), (12, 3, "CA-7"), (12, 8, "CA-8"), (12, 10, "CA-9"),
]:
    add("bmis", d(m, day), "assignment", name, "Canvas shows CA-9 due 11:59 pm." if name == "CA-9" else "")
add("bmis", d(12, 8), "project", "Final project: submit one-line problem in Canvas", "\"The problem I'm solving is ____ for ____.\"", "high")
add("bmis", d(12, 14), "project", "Final project: submit live link in Canvas", "Due 11:59 pm. Link must load, be on .pages.dev / .workers.dev / .github.io, and show your name.", "high")
add("bmis", d(12, 14), "project", "Final project: write the three problem lines + \"Did it work?\" on home page", "Your own words, no AI. Test it with someone first.", "high")
add("bmis", None, "project", "Final project presentation", "Finals week. Check the time in Canvas.", "high")

# ---------------- ACCT 260 (MWF) ----------------
for m, day, ch in [(9, 4, 1), (9, 14, 2), (9, 21, 3), (9, 28, 4), (10, 9, 5), (10, 12, 6), (10, 21, 7),
                   (10, 26, 8), (11, 6, 9), (11, 13, 10), (11, 20, 11), (12, 2, 12)]:
    add("acct", d(m, day), "reading", f"Read Ch {ch}")
for m, day, chs in [(9, 13, "Ch 1"), (9, 20, "Ch 2"), (9, 27, "Ch 3"), (10, 4, "Ch 4"), (10, 18, "Ch 5 & 6"),
                    (11, 1, "Ch 7 & 8"), (11, 15, "Ch 9"), (11, 22, "Ch 10"), (12, 6, "Ch 11 & 12")]:
    add("acct", d(m, day), "assignment", f"Connect homework: {chs}", "Due 11:00 pm. No late homework accepted.")
add("acct", d(10, 7), "exam", "Exam 1 (Ch 1-4)", "Closed book. Bring a basic four-function calculator.", "high")
add("acct", d(11, 4), "exam", "Exam 2 (Ch 5-8)", "Closed book. Bring a basic four-function calculator.", "high")
add("acct", d(12, 11), "exam", "Exam 3 (Ch 9-12)", "Closed book. Bring a basic four-function calculator.", "high")
add("acct", d(12, 15), "project", "Final project group presentation",
    "10:10 section: Tue Dec 15, 1-3 pm. 11:15 section: Thu Dec 17, 8-10 am. Move this to your section's day.", "high")

# ---------------- MGMT 350 (Tue/Thu) ----------------
NOV5 = "From Nov 5 on, Canvas says to use the updated schedule. Double-check this date."
M = [
    (9, 1, "assignment", "Rubin and Fisher tests + Notecards", "Due at end of class."),
    (9, 8, "assignment", "First Resume", ""),
    (9, 15, "assignment", "Gemini Notebook", "Due before class."),
    (9, 15, "reading", "Read Ch 1: Why Study HRM? (pp. 4-13)", ""),
    (9, 17, "reading", "Read Ch 2: Strategic Planning & High-Performance Work Systems (pp. 38-51)", ""),
    (9, 17, "project", "Group Project Part 1", "Due at end of class."),
    (9, 22, "reading", "Read: Counseling and Discipline (pp. 361-368)", "Guest speaker Keith Lucas."),
    (9, 24, "reading", "Read Ch 2: DEI & The Upshot (pp. 52-56)", ""),
    (9, 24, "assignment", "First Resume - the CPD Way", "Due at end of class."),
    (9, 29, "reading", "Read Ch 3: Managing People Fairly & EEO Laws (pp. 77-91)", ""),
    (9, 29, "assignment", "Peer Resume Reviews", "Due at end of class."),
    (10, 1, "reading", "Read: Organizational Ethics & Personal Responsibility (pp. 514-524)", "No class meeting."),
    (10, 6, "assignment", "Truly Human Leadership Kahoot", "Due before class."),
    (10, 6, "reading", "Read Ch 3: Microaggressions & Religious Discrimination (pp. 92-100)", ""),
    (10, 13, "reading", "Read Ch 4", "Guest speakers from the Gund Company."),
    (10, 15, "reading", "Read Ch 4: Workforce Planning (pp. 117-118)", ""),
    (10, 15, "assignment", "Start-Stop-Continue Survey", ""),
    (10, 15, "assignment", "Resubmit First Resume - the CPD Way", "Due at end of class."),
    (10, 22, "reading", "Read Ch 4: Job Analysis (pp. 118-125)", ""),
    (10, 22, "project", "Group Project Part 2", "Due at end of class."),
    (10, 22, "assignment", "Job Ad", "Due at end of class."),
    (10, 29, "exam", "Test 1", ""),
    (11, 3, "reading", "Read Ch 5 part 1", "Test review in class."),
    (11, 5, "reading", "Read Ch 5 part 2 + Ch 6: Selection Process & Interviews (pp. 190-209)", NOV5),
    (11, 5, "reading", "Read: Recruiting Process (pp. 156-176)", NOV5),
    (11, 5, "assignment", "Job Ad Targeted Resume", "Due at end of class. " + NOV5),
    (11, 5, "assignment", "Zine exercise", "Due at end of class. " + NOV5),
    (11, 5, "project", "Group Project Part 3", "The old schedule doesn't show a date for this. " + NOV5),
    (11, 10, "reading", "Read Ch 6: Background Checks & Hiring (pp. 211-215)", NOV5),
    (11, 10, "project", "Group Project Part 4", "Due at end of class. " + NOV5),
    (11, 12, "reading", "Read Ch 9: Performance Management Systems (pp. 314-322)", NOV5),
    (11, 12, "assignment", "Job Ad Targeted Resume Peer Reviews", "Due at end of class. " + NOV5),
    (11, 17, "reading", "Read Ch 9: Who Should Assess Performance? (pp. 322-338)", NOV5),
    (11, 17, "assignment", "Barry-Wehmiller case", "Due at end of class. " + NOV5),
    (11, 19, "reading", "Read Ch 10: Employee Rights & Employment-at-Will (pp. 355-361)", NOV5),
    (11, 19, "project", "Group Project Part 5", "Due at end of class. " + NOV5),
    (11, 19, "assignment", "Resubmit Job Ad Targeted Resume (optional)", NOV5),
    (11, 24, "reading", "Read Ch 11 (pp. 395-400) + Ch 12 (pp. 436-442)", "Online class day. " + NOV5),
    (12, 1, "assignment", "Compensation Kahoot", "Due before class. " + NOV5),
    (12, 3, "exam", "Test 2", NOV5),
    (12, 8, "project", "Group presentation", "Presentations are Dec 8 and Dec 10. Move this to your group's day. " + NOV5),
    (12, 13, "assignment", "Group Evaluation", "Final assignments due Sunday. " + NOV5),
    (12, 13, "assignment", "Final Extra Credit", "Final assignments due Sunday. " + NOV5),
    (12, 16, "exam", "Optional comprehensive final (10:30 am)", "Replaces one test grade. " + NOV5),
]
for m, day, t, title, notes in M:
    add("mgmt", d(m, day), t, title, notes, "high" if t == "exam" and "Optional" not in title else "normal")

# ---------------- BIOL 104 (Wed/Fri) ----------------
B = [
    (9, 2, "reading", "Read Healing Earth: Intro", ""),
    (9, 4, "assignment", "Intro form", "Due Fri 9:05 am."),
    (9, 4, "assignment", "Video introduction", "Due Fri 9:05 am."),
    (9, 4, "assignment", "\"What I wish...\"", "Due Fri 9:05 am."),
    (9, 16, "reading", "Read Healing Earth: Kakadu & Mirrar, Biodiversity & Science, LS Intro", ""),
    (9, 16, "quiz", "Online Quiz 1 & Fundamentals", "Due Wednesday."),
    (9, 16, "assignment", "Wizards & Prophets", "Due Wednesday."),
    (9, 18, "assignment", "Case Study: Kakadu & Mirrar", "Due Fri 9:05 am."),
    (9, 23, "reading", "Read Healing Earth: Biodiversity", ""),
    (10, 2, "quiz", "Online Quiz 2 & Fundamentals", "Due Fri 9:05 am."),
    (10, 7, "reading", "Read Healing Earth: Natural Resources", ""),
    (10, 7, "assignment", "ESA Assignment", "Due Wednesday."),
    (10, 9, "assignment", "Salmon Genetics", "Due Fri 9:05 am."),
    (10, 16, "quiz", "Online Quiz 3 & Fundamentals", "Due Fri 9:05 am."),
    (10, 21, "exam", "Exam I", ""),
    (11, 4, "reading", "Read Healing Earth: Energy + Food", ""),
    (11, 6, "assignment", "Photosynthesis practice", "Due Fri 9:05 am."),
    (11, 13, "quiz", "Online Quiz 4 & Fundamentals", "Due Fri 9:05 am."),
    (11, 18, "reading", "Read Healing Earth: Climate Change", ""),
    (11, 18, "assignment", "Case study: Mongolian Herders", "Due Wednesday."),
    (12, 4, "quiz", "Online Quiz 5 & Fundamentals", "Due Fri 9:05 am."),
    (12, 9, "project", "Science in the News presentation", "Presentations are Dec 9 and Dec 11. Move this to your day."),
    (12, 11, "project", "Science in the News report", "Due Fri 9:05 am."),
    (12, 16, "exam", "Final exam (8:00-10:00 am)", ""),
]
for m, day, t, title, notes in B:
    add("biol", d(m, day), t, title, notes, "high" if t == "exam" else "normal")

# ---------------- PHIL 201 Philosophy of Human Nature (Tue/Thu) ----------------
QZ = "Short reading quiz at the start of class."
P = [
    (9, 1, "reading", "Read the syllabus + timeline (workbook p. 69)", ""),
    (9, 3, "reading", "Read Apology, pp. 21-32 (questions 1-17)", QZ),
    (9, 8, "reading", "Read Apology, pp. 32-46 (questions 18-24)", QZ),
    (9, 10, "reading", "Read Republic Book 5, pp. 166-175", QZ),
    (9, 17, "reading", "Read Republic Book 6, pp. 176-198", QZ),
    (9, 22, "reading", "Read Republic Books 6-7, pp. 198-215", QZ),
    (9, 24, "reading", "Read Republic, finish Book 7, pp. 215-237", QZ),
    (9, 29, "assignment", "Plato reflection paper", "Write at home (max 2 pages), hand in at the exam."),
    (9, 29, "exam", "Unit exam: Plato", "Review sheet on workbook p. 90."),
    (10, 1, "reading", "Read Confessions Book 1, pp. 3-21 + biography (p. 73)", QZ),
    (10, 6, "reading", "Read Confessions Book 2 + tripartition (p. 74) + Genesis 3", QZ),
    (10, 8, "reading", "Read Confessions Book 3 + notes on Cicero (p. 75)", QZ),
    (10, 13, "reading", "Read Confessions Book 4", QZ),
    (10, 15, "reading", "Read Confessions Book 5", QZ),
    (10, 20, "reading", "Read Confessions Book 6", QZ),
    (10, 22, "reading", "Read Confessions Book 7, pp. 117-129", QZ),
    (10, 27, "reading", "Read Confessions Book 7, pp. 129-137", QZ),
    (10, 29, "reading", "Read Confessions Book 8", QZ),
    (11, 3, "reading", "Read Confessions Book 9", QZ),
    (11, 5, "assignment", "Augustine reflection paper", "Write at home (max 2 pages), hand in at the exam."),
    (11, 5, "exam", "Unit exam: Augustine", "Review sheet on workbook p. 91."),
    (11, 10, "reading", "Read Bacon, Great Instauration, pp. 66-76", QZ),
    (11, 12, "reading", "Read Bacon, New Atlantis, pp. 241-255", QZ),
    (11, 17, "reading", "Read New Atlantis, pp. 255-268", QZ),
    (11, 19, "reading", "Read Rousseau, Discourse, pp. 45-56 + notes iii, v, vi, viii", QZ),
    (11, 24, "reading", "Read Discourse, pp. 56-69 + notes x, xii, xv", QZ + " Class still meets before Thanksgiving."),
    (12, 1, "reading", "Read Discourse, pp. 69-80 + note xvi", QZ),
    (12, 3, "reading", "Read Discourse, pp. 80-92 (finish)", QZ),
    (12, 8, "reading", "Read preface to the Second Discourse, pp. 39-43 (recommended)", "Class: comparison of the philosophers, prep for the final."),
    (12, 16, "assignment", "Final reflection paper", "Write at home, hand in at the final."),
    (12, 16, "exam", "Final exam", "Section 3 (9:30 class): 1:00-3:00 pm. Section 4 (11:00 class): 3:30-5:30 pm. Review sheet on workbook p. 92."),
]
for m, day, t, title, notes in P:
    add("phil", d(m, day), t, title, notes, "high" if t == "exam" else "normal")

# ---------------- BIOL 104L lab (by week; due at the start of your lab) ----------------
LABDUE = "Due at the start of your lab."
L = [
    (1, "other", "Lab: Introduction to Scientific Inquiry", "Labs meet this week."),
    (1, "assignment", "DocuSign waiver (sign electronically)", LABDUE),
    (1, "assignment", "Course materials check-in", LABDUE),
    (2, "other", "Hemmingson Greenhouse planting session", "No regular lab. Attend one session. The syllabus says 8/8 or 8/9, which is probably 9/8 or 9/9."),
    (3, "other", "Lab: Conducting a Scientific Investigation", "Labs DO meet Tuesday 9/15."),
    (3, "assignment", "Introduction to Scientific Inquiry", LABDUE),
    (4, "other", "Lab: Water Week 1 - Your Local Water", ""),
    (4, "assignment", "Conducting a Scientific Investigation", LABDUE),
    (5, "other", "Lab: Water Week 2 - Water Quality Testing", ""),
    (5, "assignment", "Water Week 1", LABDUE),
    (6, "other", "Lab: Water Week 3 - Stream Sampling field trip", "Dress for work and weather."),
    (6, "assignment", "Water Week 2", LABDUE),
    (6, "reading", "Readings + pre-lab activity for Water Week 4", ""),
    (7, "other", "Lab: Water Week 4 - Water Quality Analysis", ""),
    (7, "assignment", "Stream Sampling Techniques", LABDUE),
    (8, "other", "Hemmingson Greenhouse session", "No regular lab. Attend one session: 10/20 or 10/21."),
    (9, "other", "Lab: Sustainable Agriculture field trip", "Dress for weather and work. No open-toe shoes."),
    (9, "assignment", "Water Week 4", LABDUE),
    (10, "other", "Lab: Fermentation", ""),
    (10, "assignment", "Sustainable Agriculture Field Trip Reflection", LABDUE),
    (11, "other", "Lab: Ecosystem Structure - Owl Pellets", ""),
    (11, "assignment", "Fermentation", LABDUE),
    (12, "other", "Lab: Addressing Change with Innovation", ""),
    (12, "assignment", "Ecosystem Structure - Owl Pellets", LABDUE),
    (13, "other", "Hemmingson Greenhouse session", "No regular lab. Attend one session: 11/23 or 11/24."),
    (13, "other", "Eat sustainably grown food", ""),
    (14, "other", "Lab: Sustainable Agriculture Reflection/Summary", ""),
    (14, "assignment", "Addressing Change with Innovation", LABDUE),
    (15, "other", "Lab: Fisheries Management", ""),
    (15, "assignment", "Sustainable Agriculture Reflection/Summary", LABDUE),
    (15, "assignment", "Fisheries Management", "Due the same week as the lab."),
    (16, "other", "Make-up lab (only if you missed a lab)", "Topic TBA. Completed the same day. Delete this if you haven't missed a lab."),
]
for w, t, title, notes in L:
    add("lab", None, t, title, notes, week=w)

# ---------------- weekly meetings ----------------
for w in range(1, WEEKS + 1):
    mon = START + timedelta(days=(w - 1) * 7)
    add("club", mon, "meeting", "JFVP meeting (3:30-5:30)")
    add("club", mon + timedelta(days=4), "meeting", "JFVP meeting (12:30-2:30)")

# ---------------- build data.js ----------------
import hashlib


def week_of(day):
    return max(1, min(WEEKS, (day - START).days // 7 + 1))


def sort_day(t):
    if t["when"]:
        return t["when"]
    return START + timedelta(days=((t["week"] or WEEKS) - 1) * 7)


out = []
seen = set()
for k, t in enumerate(sorted(tasks, key=lambda t: (sort_day(t), t["course"]))):
    when = t["when"]
    wk = week_of(when) if when else (t["week"] or WEEKS)
    done = (when < TODAY) if when else (START + timedelta(days=wk * 7) <= TODAY)
    key = f'{t["course"]}|{when or wk}|{t["title"]}'
    tid = hashlib.md5(key.encode()).hexdigest()[:10]
    assert tid not in seen, key
    seen.add(tid)
    item = {"id": tid, "c": t["course"], "type": t["type"], "title": t["title"], "week": wk}
    if when:
        item["due"] = when.isoformat()
    if t["notes"]:
        item["notes"] = t["notes"]
    if t["priority"] == "high":
        item["high"] = True
    if wk < DONE_BEFORE_WEEK:
        item["done"] = True
    out.append(item)

data = {
    "version": 3,
    "semester": {"name": "Fall 2026", "start": START.isoformat(), "weeks": WEEKS},
    "courses": [{"id": k, "name": n, "color": c, "full": f} for k, n, c, f in COURSES],
    "tasks": out,
}
with open(sys.argv[1], "w") as fh:
    fh.write("/* Jordan's Fall 2026 coursework, built from the course syllabi and Canvas schedules. */\n")
    fh.write("window.PBP_DATA = ")
    json.dump(data, fh, indent=1)
    fh.write(";\n")
print("tasks:", len(out), "pre-checked:", sum(1 for t in out if t.get("done")))
