
from __future__ import annotations

import cgi
import io
import json
import os
import re
import sys
import threading
import urllib.parse
import zlib
from datetime import datetime
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
TEMPLATES_DIR = BASE_DIR / "application" / "templates"
STATIC_DIR = BASE_DIR / "application" / "static"
DB_PATH = BASE_DIR / "database" / "medic_db.json"
DB_LOCK = threading.Lock()

DEFAULT_DB = {"users": {}, "reports": {}}

KNOWN_LABELS = {
    "white blood cell": {"en": "white blood cell count", "zh": "白细胞", "ms": "kiraan sel darah putih"},
    "wbc": {"en": "white blood cell count", "zh": "白细胞", "ms": "kiraan sel darah putih"},
    "neutrophil": {"en": "neutrophil count", "zh": "中性粒细胞", "ms": "kiraan neutrofil"},
    "lymphocyte": {"en": "lymphocyte count", "zh": "淋巴细胞", "ms": "kiraan limfosit"},
    "atypical lymphocyte": {"en": "atypical lymphocytes", "zh": "非典型淋巴细胞", "ms": "limfosit atipikal"},
    "hemoglobin": {"en": "hemoglobin", "zh": "血红蛋白", "ms": "hemoglobin"},
    "platelet": {"en": "platelet count", "zh": "血小板", "ms": "kiraan platelet"},
    "dengue igm": {"en": "Dengue IgM", "zh": "登革热 IgM", "ms": "Denggi IgM"},
    "dengue igg": {"en": "Dengue IgG", "zh": "登革热 IgG", "ms": "Denggi IgG"},
    "alt": {"en": "ALT", "zh": "ALT", "ms": "ALT"},
    "ast": {"en": "AST", "zh": "AST", "ms": "AST"},
    "bilirubin": {"en": "bilirubin", "zh": "胆红素", "ms": "bilirubin"},
    "cholesterol": {"en": "cholesterol", "zh": "胆固醇", "ms": "kolesterol"},
    "ldl": {"en": "LDL", "zh": "LDL", "ms": "LDL"},
    "hdl": {"en": "HDL", "zh": "HDL", "ms": "HDL"},
    "creatinine": {"en": "creatinine", "zh": "肌酐", "ms": "kreatinin"},
    "egfr": {"en": "eGFR", "zh": "eGFR", "ms": "eGFR"},
    "potassium": {"en": "potassium", "zh": "钾", "ms": "kalium"},
    "sodium": {"en": "sodium", "zh": "钠", "ms": "natrium"},
    "glucose": {"en": "glucose", "zh": "血糖", "ms": "glukosa"},
    "hba1c": {"en": "HbA1c", "zh": "糖化血红蛋白", "ms": "HbA1c"},
}

SEVERITY_LABELS = {
    "en": {"normal": "Normal", "watch": "Review", "urgent": "Urgent"},
    "zh": {"normal": "正常", "watch": "复查", "urgent": "需注意"},
    "ms": {"normal": "Normal", "watch": "Semak", "urgent": "Urgent"},
}

def load_db() -> Dict[str, Any]:
    with DB_LOCK:
        if not DB_PATH.exists():
            DB_PATH.write_text(json.dumps(DEFAULT_DB, ensure_ascii=False, indent=2), encoding="utf-8")
            return json.loads(json.dumps(DEFAULT_DB))
        try:
            return json.loads(DB_PATH.read_text(encoding="utf-8"))
        except Exception:
            return json.loads(json.dumps(DEFAULT_DB))

def save_db(db: Dict[str, Any]) -> None:
    with DB_LOCK:
        DB_PATH.write_text(json.dumps(db, ensure_ascii=False, indent=2), encoding="utf-8")

def now_text() -> str:
    return datetime.now().strftime("%d %b %Y, %I:%M %p")

def safe_email(email: str) -> str:
    return (email or "").strip().lower()

def format_num(val: float) -> str:
    if float(val).is_integer():
        return str(int(val))
    return f"{val:.1f}".rstrip("0").rstrip(".")

def parse_range(range_text: str) -> Optional[Tuple[Optional[float], Optional[float]]]:
    nums = re.findall(r"-?\d+(?:\.\d+)?", range_text or "")
    if not nums:
        return None
    if len(nums) == 1:
        return (None, float(nums[0]))
    return (float(nums[0]), float(nums[1]))

def translate_label(label: str, lang: str) -> str:
    key = label.lower()
    for k, v in KNOWN_LABELS.items():
        if k in key:
            return v.get(lang, v["en"])
    return label.strip()

def classify_value(value: float, range_text: str) -> str:
    rng = parse_range(range_text)
    if not rng:
        return "watch"
    low, high = rng
    if low is not None and value < low:
        return "low"
    if high is not None and value > high:
        return "high"
    return "normal"

def extract_label_and_value(line: str) -> Optional[Dict[str, Any]]:
    s = " ".join((line or "").replace("：", ":").split())
    if not s or s.lower().startswith("flag") or "results outside reference range" in s.lower():
        return None

    # positive/negative lines
    m = re.match(r"^(.*?)\s+(POSITIVE|NEGATIVE)\s*$", s, flags=re.I)
    if m:
        return {
            "type": "text",
            "label": m.group(1).strip(),
            "status": m.group(2).upper(),
        }

    # value + range lines
    m = re.match(
        r"^(.*?)\s+\*?\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Z0-9^/%\-.]*)\s*(?:\(\s*([^)]+?)\s*\))?\s*$",
        s,
        flags=re.I,
    )
    if m:
        return {
            "type": "numeric",
            "label": m.group(1).strip(),
            "value": float(m.group(2)),
            "unit": (m.group(3) or "").strip(),
            "range": (m.group(4) or "").strip(),
        }

    return None

def analyze_text(text: str, lang: str = "en") -> Dict[str, Any]:
    lines = [ln.strip() for ln in (text or "").replace("\r", "\n").split("\n") if ln.strip()]
    findings: List[Dict[str, Any]] = []
    categories = set()

    for line in lines:
        parsed = extract_label_and_value(line)
        if not parsed:
            continue
        if parsed["type"] == "text":
            label = parsed["label"]
            status = parsed["status"]
            key = label.lower()
            if "dengue igm" in key and status == "POSITIVE":
                categories.add("dengue")
            findings.append({
                "type": "text",
                "label": label,
                "key": key,
                "status": status,
                "severity": "urgent" if status == "POSITIVE" else "watch",
            })
            continue

        label = parsed["label"]
        value = parsed["value"]
        unit = parsed["unit"]
        range_text = parsed["range"]
        severity = classify_value(value, range_text)
        key = label.lower()

        if any(x in key for x in ["white blood cell", "wbc", "neutroph", "lymphocyte", "platelet"]):
            categories.add("blood_count")
        if any(x in key for x in ["alt", "ast", "bilirubin", "cholesterol", "ldl", "hdl"]):
            categories.add("liver_lipids")
        if any(x in key for x in ["creatinine", "egfr", "potassium", "sodium"]):
            categories.add("kidney_electrolytes")
        if any(x in key for x in ["glucose", "hba1c"]):
            categories.add("sugar")

        findings.append({
            "type": "numeric",
            "label": label,
            "key": key,
            "value": value,
            "unit": unit,
            "range": range_text,
            "severity": severity,
        })

    abnormal = [f for f in findings if f.get("severity") in {"low", "high", "urgent"} or f.get("status") == "POSITIVE"]
    severe = sum(1 for f in abnormal if f.get("severity") in {"urgent", "high", "low"} and (f.get("key") in {"platelet", "creatinine", "egfr", "potassium"} or f.get("status") == "POSITIVE"))
    combined_note = []
    if lang == "zh":
        combined_note = ["根据这份报告："]
    elif lang == "ms":
        combined_note = ["Berdasarkan laporan ini:"]
    else:
        combined_note = ["Based on this report:"]

    if len(abnormal) == 0:
        if lang == "zh":
            summary_lines = ["未发现明显重大异常。"]
            recommendation_lines = ["建议维持均衡饮食、规律作息和定期体检。", "这是 AI 辅助教育支持，不是医生。"]
        elif lang == "ms":
            summary_lines = ["Tiada keabnormalan besar dikesan."]
            recommendation_lines = ["Teruskan pemakanan seimbang, rehat yang baik, dan pemeriksaan rutin.", "Ini ialah sokongan pendidikan berasaskan AI sahaja."]
        else:
            summary_lines = ["No major abnormality detected."]
            recommendation_lines = ["Continue balanced meals, regular movement, and routine check-ups.", "This is AI-assisted educational support only."]
        return {
            "findings": [],
            "abnormal_count": 0,
            "severity": "normal",
            "severity_label": SEVERITY_LABELS[lang]["normal"],
            "summary_lines": summary_lines,
            "recommendation_lines": recommendation_lines,
            "summary_short": summary_lines[0],
            "combined_note": "",
            "categories": sorted(categories),
        }

    if lang == "zh":
        summary_lines = [f"发现 {len(abnormal)} 项异常结果。"]
    elif lang == "ms":
        summary_lines = [f"{len(abnormal)} keputusan abnormal ditemui."]
    else:
        summary_lines = [f"{len(abnormal)} abnormal results were found."]

    for f in findings:
        if f.get("severity") not in {"low", "high", "urgent"} and f.get("status") != "POSITIVE":
            continue

        label_lang = translate_label(f["label"], lang)
        if f["type"] == "text" and f.get("status") == "POSITIVE":
            if "dengue" in f["key"]:
                if lang == "zh":
                    summary_lines.append(f"{label_lang} 呈阳性，可能提示近期登革热感染。")
                elif lang == "ms":
                    summary_lines.append(f"{label_lang} adalah positif dan mungkin menunjukkan jangkitan denggi baru-baru ini.")
                else:
                    summary_lines.append(f"{label_lang} is positive and may suggest a recent dengue infection.")
            else:
                if lang == "zh":
                    summary_lines.append(f"{label_lang} 呈阳性。")
                elif lang == "ms":
                    summary_lines.append(f"{label_lang} adalah positif.")
                else:
                    summary_lines.append(f"{label_lang} is positive.")
            continue

        value_text = format_num(f["value"])
        unit = f" {f['unit']}" if f.get("unit") else ""
        range_text = f.get("range") or ""
        if f["severity"] == "low":
            if lang == "zh":
                summary_lines.append(f"你的{label_lang}偏低，数值为 {value_text}{unit}（常见范围 {range_text}）。")
            elif lang == "ms":
                summary_lines.append(f"{label_lang} anda rendah pada {value_text}{unit} (julat biasa {range_text}).")
            else:
                summary_lines.append(f"Your {label_lang} is low at {value_text}{unit} (normal range {range_text}).")
        elif f["severity"] == "high":
            if lang == "zh":
                summary_lines.append(f"你的{label_lang}偏高，数值为 {value_text}{unit}（常见范围 {range_text}）。")
            elif lang == "ms":
                summary_lines.append(f"{label_lang} anda tinggi pada {value_text}{unit} (julat biasa {range_text}).")
            else:
                summary_lines.append(f"Your {label_lang} is high at {value_text}{unit} (normal range {range_text}).")
        else:
            if lang == "zh":
                summary_lines.append(f"你的{label_lang}为 {value_text}{unit}（常见范围 {range_text}）。")
            elif lang == "ms":
                summary_lines.append(f"{label_lang} anda ialah {value_text}{unit} (julat biasa {range_text}).")
            else:
                summary_lines.append(f"Your {label_lang} is {value_text}{unit} (normal range {range_text}).")

    if lang == "zh":
        recommendation_lines = ["建议到诊所或医院作进一步评估。"]
    elif lang == "ms":
        recommendation_lines = ["Sila aturkan semakan di klinik atau hospital untuk penilaian yang betul."]
    else:
        recommendation_lines = ["Please arrange a clinic or hospital review for proper assessment."]

    if "dengue" in categories:
        if lang == "zh":
            recommendation_lines.append("请多喝水、充分休息，并留意出血、呕吐、严重无力或头晕等警号。")
        elif lang == "ms":
            recommendation_lines.append("Minum air secukupnya, berehat, dan pantau tanda amaran seperti pendarahan, muntah, lemah teruk, atau pening.")
        else:
            recommendation_lines.append("Drink enough water, rest well, and watch for warning signs such as bleeding, vomiting, severe weakness, or dizziness.")

    if "blood_count" in categories:
        if lang == "zh":
            recommendation_lines.append("在医生复查前，先避免饮酒、过于油腻的食物和太劳累的活动。")
        elif lang == "ms":
            recommendation_lines.append("Elakkan alkohol, makanan terlalu berminyak, dan aktiviti yang terlalu memenatkan sehingga dinilai semula.")
        else:
            recommendation_lines.append("Avoid alcohol, very oily food, and heavy exertion until reviewed.")

    if "liver_lipids" in categories:
        if lang == "zh":
            recommendation_lines.append("先减少酒精、油炸食物和高脂饮食。")
        elif lang == "ms":
            recommendation_lines.append("Kurangkan alkohol, makanan bergoreng, dan makanan tinggi lemak dahulu.")
        else:
            recommendation_lines.append("Reduce alcohol, fried food, and heavy fatty meals for now.")

    if "kidney_electrolytes" in categories:
        if lang == "zh":
            recommendation_lines.append("注意补水，并按医生建议安排复检。")
        elif lang == "ms":
            recommendation_lines.append("Perhatikan pengambilan cecair dan ikut nasihat doktor tentang ujian ulangan.")
        else:
            recommendation_lines.append("Pay attention to fluid intake and follow the doctor’s advice about repeat testing.")

    if len(abnormal) >= 2 or severe >= 2:
        recommendation_lines.append({"en":"Because this may be a continuing issue, the latest and previous cases should be reviewed together.",
                                     "zh":"因为这可能属于持续性问题，建议把最新和上一轮资料一起看。",
                                     "ms":"Kerana ini mungkin isu berterusan, kes lama dan kes terkini perlu disemak bersama."}[lang])

    if lang == "zh":
        recommendation_lines.append("这是 AI 辅助教育支持，不是医生。")
    elif lang == "ms":
        recommendation_lines.append("Ini ialah sokongan pendidikan berasaskan AI sahaja.")
    else:
        recommendation_lines.append("This is AI-assisted educational support only.")

    severity = "urgent" if ("dengue" in categories or severe >= 2 or any(f.get("severity") == "urgent" for f in abnormal)) else "watch"
    severity_label = SEVERITY_LABELS[lang][severity]

    return {
        "findings": abnormal,
        "abnormal_count": len(abnormal),
        "severity": severity,
        "severity_label": severity_label,
        "summary_lines": summary_lines,
        "recommendation_lines": recommendation_lines,
        "summary_short": summary_lines[0] if summary_lines else "",
        "combined_note": combined_note[0] if combined_note else "",
        "categories": sorted(categories),
    }

def extract_pdf_text(data: bytes) -> str:
    # Basic text-based PDF extraction (works for many simple lab report PDFs)
    texts: List[str] = []
    for m in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", data, flags=re.S):
        chunk = m.group(1)
        try:
            chunk = zlib.decompress(chunk)
        except Exception:
            try:
                chunk = zlib.decompress(chunk, -zlib.MAX_WBITS)
            except Exception:
                pass
        s = chunk.decode("latin1", errors="ignore")

        # Strings before Tj/TJ operators
        for raw in re.findall(r"\((?:\\.|[^()])*\)\s*Tj", s):
            inner = raw.split(")", 1)[0][1:]
            texts.append(_unescape_pdf_text(inner))
        for arr in re.findall(r"\[(.*?)\]\s*TJ", s, flags=re.S):
            for inner in re.findall(r"\((?:\\.|[^()])*\)", arr):
                texts.append(_unescape_pdf_text(inner[1:-1]))

        # If above didn't catch anything, harvest any text-looking strings
        if not texts:
            for inner in re.findall(r"\((?:\\.|[^()]){2,}\)", s):
                texts.append(_unescape_pdf_text(inner[1:-1]))
    return "\n".join(t for t in texts if t.strip())

def _unescape_pdf_text(s: str) -> str:
    s = s.replace(r"\n", "\n").replace(r"\r", "\r").replace(r"\t", "\t")
    s = s.replace(r"\(", "(").replace(r"\)", ")").replace(r"\\", "\\")
    return s

def extract_upload_text(field_item) -> Tuple[str, str]:
    filename = getattr(field_item, "filename", "") or ""
    name = filename.lower()
    content = field_item.file.read() if hasattr(field_item, "file") else b""
    if isinstance(content, str):
        content = content.encode("utf-8", errors="ignore")
    if name.endswith(".pdf"):
        text = extract_pdf_text(content)
        return filename, text
    if name.endswith(".csv") or name.endswith(".txt") or not name:
        try:
            return filename, content.decode("utf-8")
        except Exception:
            return filename, content.decode("latin1", errors="ignore")
    # fallback
    try:
        return filename, content.decode("utf-8")
    except Exception:
        return filename, content.decode("latin1", errors="ignore")

class MedicHandler(SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        # keep console cleaner
        sys.stdout.write("%s - - [%s] %s\n" % (self.address_string(), self.log_date_time_string(), format%args))

    def translate_path(self, path: str) -> str:
        # Serve our template/static files from project structure
        parsed = urllib.parse.urlparse(path)
        clean = parsed.path
        if clean == "/" or clean == "":
            return str(TEMPLATES_DIR / "index.html")
        if clean == "/index.html":
            return str(TEMPLATES_DIR / "index.html")
        if clean == "/profile.html":
            return str(TEMPLATES_DIR / "profile.html")
        if clean == "/future.html":
            return str(TEMPLATES_DIR / "future.html")
        if clean == "/about.html":
            return str(TEMPLATES_DIR / "about.html")
        if clean.startswith("/static/"):
            rel = clean[len("/static/"):]
            return str(STATIC_DIR / rel)
        return str(TEMPLATES_DIR / "index.html")

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/user":
            self.handle_api_user(parsed)
            return
        if parsed.path == "/api/history":
            self.handle_api_history(parsed)
            return
        if parsed.path == "/api/db":
            self.send_json(load_db())
            return
        return super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/signup":
            self.handle_api_signup()
            return
        if parsed.path == "/api/login":
            self.handle_api_login()
            return
        if parsed.path == "/api/update_email":
            self.handle_api_update_email()
            return
        if parsed.path == "/api/delete_account":
            self.handle_api_delete_account()
            return
        if parsed.path == "/api/analyze":
            self.handle_api_analyze()
            return
        self.send_error(HTTPStatus.NOT_FOUND, "Not found")

    def handle_api_user(self, parsed):
        q = urllib.parse.parse_qs(parsed.query)
        email = safe_email((q.get("email") or [""])[0])
        db = load_db()
        user = db["users"].get(email)
        if not user:
            self.send_json({"user": None})
            return
        self.send_json({"user": {"name": user.get("name",""), "email": user.get("email","")}})

    def handle_api_history(self, parsed):
        q = urllib.parse.parse_qs(parsed.query)
        email = safe_email((q.get("email") or [""])[0])
        lang = ((q.get("lang") or ["en"])[0] or "en").lower()
        db = load_db()
        history = db["reports"].get(email, [])
        # return safe, most recent first
        self.send_json({
            "history": history,
            "count": len(history),
            "lang": lang,
        })

    def handle_api_signup(self):
        data = self.read_json()
        name = (data.get("name") or "").strip()
        email = safe_email(data.get("email") or "")
        password = data.get("password") or ""
        if not name or not email or not password:
            self.send_error_json("Please fill all fields.")
            return
        db = load_db()
        if email in db["users"]:
            self.send_error_json("Account already exists.")
            return
        db["users"][email] = {"name": name, "email": email, "password": password}
        db["reports"].setdefault(email, [])
        save_db(db)
        self.send_json({"message": "Account created. You are now signed in.", "user": {"name": name, "email": email}})

    def handle_api_login(self):
        data = self.read_json()
        email = safe_email(data.get("email") or "")
        password = data.get("password") or ""
        db = load_db()
        user = db["users"].get(email)
        if not user or user.get("password") != password:
            self.send_error_json("Invalid email or password.")
            return
        self.send_json({"message": "Login successful.", "user": {"name": user.get("name", ""), "email": user.get("email", "")}})

    def handle_api_update_email(self):
        data = self.read_json()
        old_email = safe_email(data.get("old_email") or "")
        new_email = safe_email(data.get("new_email") or "")
        if not old_email or not new_email:
            self.send_error_json("Missing email.")
            return
        db = load_db()
        if old_email not in db["users"]:
            self.send_error_json("User not found.")
            return
        if new_email in db["users"] and new_email != old_email:
            self.send_error_json("Email already in use.")
            return
        user = db["users"].pop(old_email)
        user["email"] = new_email
        db["users"][new_email] = user
        if old_email in db["reports"]:
            db["reports"][new_email] = db["reports"].pop(old_email)
        save_db(db)
        self.send_json({"message": "Email updated successfully.", "user": {"name": user.get("name", ""), "email": new_email}})

    def handle_api_delete_account(self):
        data = self.read_json()
        email = safe_email(data.get("email") or "")
        db = load_db()
        db["users"].pop(email, None)
        db["reports"].pop(email, None)
        save_db(db)
        self.send_json({"message": "Account deleted."})

    def handle_api_analyze(self):
        ctype = self.headers.get("Content-Type", "")
        email = ""
        lang = "en"
        recovered = False
        text = ""
        filename = ""
        db = load_db()

        if "multipart/form-data" in ctype:
            form = cgi.FieldStorage(fp=self.rfile, headers=self.headers, environ={
                "REQUEST_METHOD": "POST",
                "CONTENT_TYPE": ctype,
            }, keep_blank_values=True)
            email = safe_email(form.getfirst("email", ""))
            lang = (form.getfirst("lang", "en") or "en").lower()
            recovered = str(form.getfirst("recovered", "0")) in {"1", "true", "True", "yes"}
            text = form.getfirst("text", "") or ""
            file_item = form["report_file"] if "report_file" in form else None
            if file_item is not None and getattr(file_item, "filename", ""):
                filename, extracted = extract_upload_text(file_item)
                if extracted.strip():
                    text = extracted
        else:
            data = self.read_json()
            email = safe_email(data.get("email") or "")
            lang = (data.get("lang") or "en").lower()
            recovered = bool(data.get("recovered", False))
            text = data.get("text") or ""

        if not text.strip():
            self.send_error_json("Please upload or paste the report text first.")
            return

        previous = None
        if email and email in db["reports"] and db["reports"][email]:
            previous = db["reports"][email][-1]
        combined = False
        combined_text = text
        if previous and not recovered:
            previous_text = previous.get("source_text", "")
            combined_text = f"{previous_text}\n\nCURRENT CASE:\n{text}"
            combined = True

        analysis = analyze_text(combined_text, lang=lang)
        timestamp = datetime.now().isoformat(timespec="seconds")
        file_name = filename or ("Unnamed report" if lang == "en" else "未命名报告" if lang == "zh" else "Laporan tanpa nama")

        result = {
            "id": f"case_{timestamp.replace(':','').replace('-','').replace('T','_')}",
            "file_name": file_name,
            "source_text": text,
            "time": timestamp,
            "time_text": now_text(),
            "lang": lang,
            "combined": combined,
            "recovered": recovered,
            "severity": analysis["severity"],
            "severity_label": analysis["severity_label"],
            "abnormal_count": analysis["abnormal_count"],
            "summary_lines": analysis["summary_lines"],
            "recommendation_lines": analysis["recommendation_lines"],
            "summary_short": analysis["summary_short"],
            "summary_text": " ".join(analysis["summary_lines"]),
            "recommendation_text": " ".join(analysis["recommendation_lines"]),
            "history_count": len(db["reports"].get(email, [])) + (1 if email else 0),
        }

        if combined:
            if lang == "zh":
                result["summary_lines"].append("这看起来像是上一轮案例的延续。")
            elif lang == "ms":
                result["summary_lines"].append("Ini nampak seperti sambungan kepada kes terdahulu.")
            else:
                result["summary_lines"].append("This looks like a continuation of the previous case.")

        if email:
            db["reports"].setdefault(email, [])
            db["reports"][email].append(result)
            save_db(db)
            result["history_count"] = len(db["reports"][email])

        self.send_json(result)

    def read_json(self) -> Dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0") or "0")
        raw = self.rfile.read(length) if length else b"{}"
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def send_error_json(self, message: str, status: int = 400):
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(json.dumps({"error": message}, ensure_ascii=False).encode("utf-8"))

    def send_json(self, payload: Dict[str, Any], status: int = 200):
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(json.dumps(payload, ensure_ascii=False).encode("utf-8"))

def ensure_files():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    if not DB_PATH.exists():
        DB_PATH.write_text(json.dumps(DEFAULT_DB, ensure_ascii=False, indent=2), encoding="utf-8")

def run():
    ensure_files()
    port = 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), MedicHandler)
    print(f"MEDIC REPORT ANALYSER running at http://127.0.0.1:{port}/index.html")
    try:
        import webbrowser
        webbrowser.open(f"http://127.0.0.1:{port}/index.html")
    except Exception:
        pass
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopping server...")
    finally:
        server.server_close()

if __name__ == "__main__":
    run()
