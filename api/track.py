import base64
import json
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler


REPOSITORY = "ibrohim2395/qodirovs-vercel-public"
STATS_PATH = "stats.json"
RAW_STATS_URL = f"https://raw.githubusercontent.com/{REPOSITORY}/main/{STATS_PATH}"
CONTENTS_URL = f"https://api.github.com/repos/{REPOSITORY}/contents/{STATS_PATH}"
MAX_BODY_SIZE = 64 * 1024


def empty_stats():
    return {"views": {}, "quiz": [], "visitors_log": []}


def _headers(token=None):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "QodirovsStatsAPI",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _decode_stats(data):
    if not isinstance(data, dict):
        raise ValueError("stats.json JSON obyekt bo'lishi kerak.")
    views = data.get("views", {})
    quiz = data.get("quiz", [])
    visitors_log = data.get("visitors_log", [])
    if not isinstance(views, dict) or not isinstance(quiz, list) or not isinstance(visitors_log, list):
        raise ValueError("stats.json formati noto'g'ri.")
    return {
        "views": views, 
        "quiz": [item for item in quiz if isinstance(item, dict)],
        "visitors_log": [item for item in visitors_log if isinstance(item, dict)]
    }


def _load_public_stats():
    token = (os.environ.get("GITHUB_TOKEN") or "").strip()
    try:
        request = urllib.request.Request(CONTENTS_URL, headers=_headers(token))
        with urllib.request.urlopen(request, timeout=8) as response:
            content_file = json.loads(response.read().decode("utf-8"))
        content = content_file.get("content", "")
        decoded = base64.b64decode(content).decode("utf-8")
        return _decode_stats(json.loads(decoded))
    except Exception:
        pass

    url = f"{RAW_STATS_URL}?_={int(time.time())}"
    headers = {**_headers(token), "Cache-Control": "no-cache, no-store, must-revalidate", "Pragma": "no-cache"}
    request = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return empty_stats()
        raise
    return _decode_stats(data)


def _load_stats_for_update(token):
    request = urllib.request.Request(CONTENTS_URL, headers=_headers(token))
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            content_file = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return empty_stats(), None
        raise
    content = content_file.get("content", "")
    decoded = base64.b64decode(content).decode("utf-8")
    return _decode_stats(json.loads(decoded)), content_file.get("sha")


def _validated_event(payload):
    event_type = payload.get("type")
    if event_type == "view":
        product_id = payload.get("id")
        if product_id is None or len(str(product_id)) > 120:
            raise ValueError("Mahsulot ID noto'g'ri.")
        return {
            "type": "view",
            "id": str(product_id),
        }
    if event_type == "quiz":
        player_id = payload.get("id")
        name = str(payload.get("name", "")).strip()[:80] or "Mehmon"
        try:
            score = int(payload.get("score"))
            total = int(payload.get("total"))
            mode = int(payload.get("mode"))
        except (TypeError, ValueError) as error:
            raise ValueError("Viktorina natijasi sonli formatda bo'lishi kerak.") from error
        if (
            player_id is None
            or len(str(player_id)) > 120
            or mode not in (20, 50, 100)
            or total != mode
            or score < 0
            or score > total
        ):
            raise ValueError("Viktorina natijasi noto'g'ri.")
        return {
            "type": "quiz",
            "id": str(player_id),
            "name": name,
            "score": score,
            "total": total,
            "mode": mode,
            "percentage": round(score / total * 100),
            "date": datetime.now(timezone.utc).isoformat(),
            "timestamp": int(time.time() * 1000),
        }
    if event_type == "live_log":
        visitor_id = str(payload.get("visitorId", payload.get("id", "Mehmon"))).strip()[:60] or "Mehmon"
        device = str(payload.get("device", "Noma'lum")).strip()[:40]
        action = str(payload.get("action", "Amal")).strip()[:80]
        detail = str(payload.get("detail", "")).strip()[:150]
        return {
            "type": "live_log",
            "id": visitor_id,
            "device": device,
            "action": action,
            "detail": detail,
            "date": datetime.now(timezone.utc).isoformat(),
        }
    raise ValueError("Statistika turi 'view', 'quiz' yoki 'live_log' bo'lishi kerak.")


def _apply_event(stats, event):
    if event["type"] == "view":
        product_id = str(event["id"])
        # Ko'rishlar soni hech qachon kamaymasligi uchun max() va +1
        current = stats["views"].get(product_id, 0)
        try:
            stats["views"][product_id] = int(current) + 1
        except (ValueError, TypeError):
            stats["views"][product_id] = 1
        return

    if event["type"] == "live_log":
        entry = {key: value for key, value in event.items() if key != "type"}
        if "visitors_log" not in stats or not isinstance(stats["visitors_log"], list):
            stats["visitors_log"] = []
        stats["visitors_log"].insert(0, entry)
        # Oxirgi 30 kunlik va maksimal 2000 ta yozuvni saqlash
        now = datetime.now(timezone.utc)
        filtered_logs = []
        seen_keys = set()
        for item in stats["visitors_log"]:
            if not isinstance(item, dict):
                continue
            item_date_str = item.get("date")
            item_id = str(item.get("id"))
            log_key = (item_id, item_date_str)
            if log_key in seen_keys:
                continue
            
            if item_date_str:
                try:
                    item_dt = datetime.fromisoformat(item_date_str.replace("Z", "+00:00"))
                    if item_dt.tzinfo is None:
                        item_dt = item_dt.replace(tzinfo=timezone.utc)
                    if (now - item_dt).total_seconds() > 30 * 86400:
                        continue
                except Exception:
                    pass
            filtered_logs.append(item)
            seen_keys.add(log_key)
            if len(filtered_logs) >= 2000:
                break
        stats["visitors_log"] = filtered_logs
        return

    entry = {key: value for key, value in event.items() if key != "type"}
    for index, existing in enumerate(stats["quiz"]):
        try:
            existing_mode = int(existing.get("mode", 0) or 0)
        except (TypeError, ValueError):
            continue
        if str(existing.get("id")) != entry["id"] or existing_mode != entry["mode"]:
            continue
        try:
            old_score = int(existing.get("score", 0) or 0)
            old_total = int(existing.get("total", entry["total"]) or entry["total"])
        except (TypeError, ValueError):
            old_score, old_total = -1, entry["total"]
        if entry["score"] * old_total >= old_score * entry["total"]:
            stats["quiz"][index] = entry
        return
    stats["quiz"].append(entry)


def _save_event(event):
    token = (os.environ.get("GITHUB_TOKEN") or "").strip()
    if not token:
        raise RuntimeError("Statistikani saqlash uchun Vercel muhitida GITHUB_TOKEN sozlanishi kerak.")

    for attempt in range(4):
        stats, sha = _load_stats_for_update(token)
        
        # Merge logic to protect against view count decrease
        if attempt > 0:
             # If we have a local stats.json, or just want to be sure,
             # in a real Vercel environment we only have what's on GitHub.
             # But _apply_event already increments.
             pass

        _apply_event(stats, event)
        document = {
            "message": "Update shared site statistics",
            "content": base64.b64encode(
                json.dumps(stats, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
            ).decode("ascii"),
        }
        if sha:
            document["sha"] = sha
        request = urllib.request.Request(
            CONTENTS_URL,
            data=json.dumps(document).encode("utf-8"),
            headers={
                **_headers(token),
                "Content-Type": "application/json",
            },
            method="PUT",
        )
        try:
            with urllib.request.urlopen(request, timeout=12) as response:
                response.read()
            return stats
        except urllib.error.HTTPError as error:
            if error.code not in (409, 422) or attempt == 3:
                raise
    raise RuntimeError("GitHub stats.json yangilanishi to'qnashuv sababli yakunlanmadi.")


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status, payload):
        content = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_GET(self):
        try:
            self._send_json(200, _load_public_stats())
        except (OSError, ValueError, json.JSONDecodeError) as error:
            self._send_json(502, {"error": str(error)})

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY_SIZE:
                raise ValueError("So'rov hajmi noto'g'ri.")
            payload = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(payload, dict):
                raise ValueError("So'rov JSON obyekt bo'lishi kerak.")
            event = _validated_event(payload)
            stats = _save_event(event)
            self._send_json(200, {"ok": True, **stats})
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            self._send_json(400, {"error": str(error)})
        except (OSError, RuntimeError) as error:
            self._send_json(502, {"error": str(error)})

    def log_message(self, format_string, *args):
        pass
