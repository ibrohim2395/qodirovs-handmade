import os
import json
import time
import urllib.error
import urllib.request
import urllib.parse
from datetime import datetime, timezone
import re

BOT_KEYWORDS = {
    'bot', 'crawler', 'spider', 'headless', 'lighthouse', 'vercel', 'yandex',
    'googlebot', 'telegrambot', 'pingdom', 'uptime', 'python', 'curl', 'wget',
    'ahrefs', 'semrush', 'dotbot', 'petalsbot', 'monitoring'
}

REPOSITORY = "ibrohim2395/qodirovs-handmade"
STATS_PATH = "stats.json"
DEVICE_MODELS_CACHE_PATH = "device_models_cache.json"
RAW_STATS_URL = f"https://raw.githubusercontent.com/{REPOSITORY}/main/{STATS_PATH}"
CONTENTS_URL = f"https://api.github.com/repos/{REPOSITORY}/contents/{STATS_PATH}"
MAX_BODY_SIZE = 64 * 1024

OPEN_ANDROID_DEVICES_JSON_URL = "https://raw.githubusercontent.com/jaredrummler/AndroidDeviceNames/master/json/devices.json"

API_MIRROR_URLS = [
    "https://api.mobilegud.com/v6/specs-phoneinfo-api/all?_=",
    "https://mydevice.io/api/getDevice?modelCode={code}&_=",
    "https://www.devicespecifications.com/en/rjs/model_list.json?_=",
    "https://mobilespecs.net/api/v1/devices?_="
]

import base64
import json
import os
import time
import urllib.error
import urllib.request
import urllib.parse
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler
import re


REPOSITORY = "ibrohim2395/qodirovs-handmade"
STATS_PATH = "stats.json"
DEVICE_MODELS_CACHE_PATH = "device_models_cache.json"
RAW_STATS_URL = f"https://raw.githubusercontent.com/{REPOSITORY}/main/{STATS_PATH}"
CONTENTS_URL = f"https://api.github.com/repos/{REPOSITORY}/contents/{STATS_PATH}"
MAX_BODY_SIZE = 64 * 1024

BOT_KEYWORDS = {
    'bot', 'crawler', 'spider', 'headless', 'lighthouse', 'vercel', 'yandex',
    'googlebot', 'telegrambot', 'pingdom', 'uptime', 'python', 'curl', 'wget',
    'ahrefs', 'semrush', 'dotbot', 'petalsbot', 'monitoring'
}

PHONE_MODELS = {
    # Samsung Galaxy S series
    "SM-S938B": "Samsung Galaxy S25 Ultra", "SM-S936B": "Samsung Galaxy S25+", "SM-S931B": "Samsung Galaxy S25",
    "SM-S928B": "Samsung Galaxy S24 Ultra", "SM-S926B": "Samsung Galaxy S24+", "SM-S921B": "Samsung Galaxy S24",
    "SM-S918B": "Samsung Galaxy S23 Ultra", "SM-S916B": "Samsung Galaxy S23+", "SM-S911B": "Samsung Galaxy S23",
    "SM-S711B": "Samsung Galaxy S23 FE", "SM-G998B": "Samsung Galaxy S21 Ultra", "SM-G991B": "Samsung Galaxy S21",
    "SM-S908B": "Samsung Galaxy S22 Ultra", "SM-S906B": "Samsung Galaxy S22+", "SM-S901B": "Samsung Galaxy S22",
    
    # Samsung Galaxy A & M & Z series
    "SM-A556B": "Samsung Galaxy A55 5G", "SM-A546B": "Samsung Galaxy A54 5G", "SM-A536B": "Samsung Galaxy A53 5G",
    "SM-A525F": "Samsung Galaxy A52", "SM-A515F": "Samsung Galaxy A51", "SM-A356B": "Samsung Galaxy A35 5G",
    "SM-A346B": "Samsung Galaxy A34 5G", "SM-A256B": "Samsung Galaxy A25 5G", "SM-A155F": "Samsung Galaxy A15",
    "SM-A145F": "Samsung Galaxy A14", "SM-A125F": "Samsung Galaxy A12", "SM-A105F": "Samsung Galaxy A10",
    "SM-F946B": "Samsung Galaxy Z Fold 5", "SM-F731B": "Samsung Galaxy Z Flip 5",
    "SM-F956B": "Samsung Galaxy Z Fold 6", "SM-F741B": "Samsung Galaxy Z Flip 6",

    # Xiaomi / Redmi / POCO
    "2602BPC18G": "POCO X8 Pro Max", "2601BPC18G": "POCO X8 Pro Max",
    "2412DPC0AG": "POCO X7 Pro", "2311DRK48G": "POCO X6 Pro", "2401PCV11G": "POCO X6",
    "23122PCD1G": "POCO F6", "24069PC21G": "POCO F6 Pro", "2312FPCA6G": "POCO M6 Pro",
    "M2007J20CG": "POCO X3 NFC", "M2102J20SG": "POCO X3 Pro",
    "24090RN4AD": "Redmi Note 14 Pro", "24094RNADG": "Redmi Note 14",
    "2312DRA50G": "Redmi Note 13 Pro 5G", "23124RN87G": "Redmi Note 13",
    "2201117PG": "Redmi Note 11S", "2201116SG": "Redmi Note 11 Pro", "M2101K6G": "Redmi Note 10 Pro",
    "24030PN60G": "Xiaomi 14 Ultra", "23127PN0CG": "Xiaomi 14", "2306EPN60G": "Xiaomi 13T Pro",
    "22011211G": "Xiaomi 12T Pro", "21091116UG": "Xiaomi 11T",

    # Oppo / Vivo / Realme / Honor
    "CPH2581": "OPPO Reno11 Pro", "CPH2471": "OPPO A78", "CPH2387": "OPPO A57",
    "V2303": "vivo V30 Pro", "V2202": "vivo V25", "V2204": "vivo V25 Pro",
    "RMX3840": "Realme 12 Pro+", "RMX3771": "Realme 11 Pro+", "RMX3710": "Realme C55",
    "ANY-NX1": "Honor 90 Lite", "LLY-LX1": "Honor X8b", "BBN-LX3": "Honor X7a"
}

def decode_phone_model(device_raw):
    if not device_raw or str(device_raw).strip() in ("K", "Noma'lum", ""):
        return "Android Telefon"
    
    device_raw = str(device_raw).strip()
    if device_raw.startswith("K •"):
        device_raw = "Android Telefon •" + device_raw[3:]
    elif device_raw.startswith("K "):
        device_raw = "Android Telefon " + device_raw[2:]
    elif device_raw == "K":
        device_raw = "Android Telefon"

    # Direct dictionary lookup first
    for code, commercial_name in PHONE_MODELS.items():
        if code in device_raw:
            device_raw = device_raw.replace(code, commercial_name)

    # Regex dynamic decoders for Samsung
    samsung_s_match = re.search(r"SM-S(9\d{2}|7\d{2})([A-Z]?)", device_raw)
    if samsung_s_match:
        num = samsung_s_match.group(1)
        gen = num[0]  # 9 for main S, 7 for FE
        series_num = num[1] # 1 -> S21/S23 FE, 2 -> S22, 3 -> S23, 4 -> S24, 5 -> S25
        type_code = num[2] # 1 -> base, 6 -> +, 8 -> Ultra
        
        gen_map = {"1": "S21", "2": "S22", "3": "S23", "4": "S24", "5": "S25"}
        model_name = gen_map.get(series_num, f"S{series_num}")
        if gen == "7":
            model_name += " FE"
        elif type_code == "8":
            model_name += " Ultra"
        elif type_code == "6":
            model_name += "+"
            
        device_raw = device_raw.replace(samsung_s_match.group(0), f"Samsung Galaxy {model_name}")

    samsung_a_match = re.search(r"SM-A(\d{2})(\d)([A-Z]?)", device_raw)
    if samsung_a_match:
        series_num = samsung_a_match.group(1) # e.g. 54, 55, 15, 35
        device_raw = device_raw.replace(samsung_a_match.group(0), f"Samsung Galaxy A{series_num}")

    # Regex decoder for Redmi/POCO/Xiaomi 10-character code pattern
    xiaomi_match = re.search(r"\b(\d{5}[A-Z0-9]{4,5}[A-Z])\b", device_raw)
    if xiaomi_match:
        code = xiaomi_match.group(1)
        if "PC" in code:
            device_raw = device_raw.replace(code, f"POCO ({code})")
        elif "RN" in code:
            device_raw = device_raw.replace(code, f"Redmi Note ({code})")
        elif "PN" in code:
            device_raw = device_raw.replace(code, f"Xiaomi ({code})")

    # Replace 3G / 4G with Mobil internet badge
    device_raw = re.sub(r"\b(4G|3G|2G|5G)\b", "📱 Mobil internet", device_raw, flags=re.IGNORECASE)

    return device_raw


DEVICE_MODELS_CACHE_PATH = "device_models_cache.json"


def _get_device_models_cache():
    """Read device_models_cache.json from disk."""
    try:
        if os.path.exists(DEVICE_MODELS_CACHE_PATH):
            with open(DEVICE_MODELS_CACHE_PATH, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception:
        pass
    return {}


def _save_device_models_cache(cache):
    """Save cache to device_models_cache.json."""
    try:
        with open(DEVICE_MODELS_CACHE_PATH, 'w', encoding='utf-8') as f:
            json.dump(cache, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def _search_device_model_duckduckgo(device_code):
    """
    Search for device model on DuckDuckGo HTML (Lite version) with 2s timeout.
    Returns commercial phone name or None if not found.
    """
    if not device_code or not isinstance(device_code, str):
        return None
    device_code = str(device_code).strip()
    if not device_code or len(device_code) < 3:
        return None

    cache = _get_device_models_cache()
    cached_result = cache.get("models", {}).get(device_code)
    if cached_result:
        cache["last_used"] = int(time.time())
        _save_device_models_cache(cache)
        return cached_result

    try:
        search_url = f"https://duckduckgo.com/html/?q={urllib.parse.quote(device_code + ' phone model')}"
        req = urllib.request.Request(search_url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64)"}, timeout=2)
        with urllib.request.urlopen(req, timeout=2) as resp:
            html = resp.read().decode('utf-8', errors='ignore')
        import re
        title_match = re.search(r'<title[^>]*>([^<]+)</title>', html, re.IGNORECASE)
        title = title_match.group(1).strip() if title_match else ""
        for x in list(title):
            if ord(x) > 127:
                title = title.replace(x, '')
        desc_match = re.search(r'<meta name="description"[^>]*content="([^"]*)"', html, re.IGNORECASE)
        desc = desc_match.group(1).strip() if desc_match else ""
        noise = ['[url=', '[/url]', '&amp;', '&#x27;', '&#39;', '&#x22;', '&quot;', 'Reviews', 'specs', 'setup', 'Find out more', 'Read more']
        for marker in noise:
            desc = desc.replace(marker, '')
        for x in list(desc):
            if ord(x) > 127:
                desc = desc.replace(x, '')
        phrases = [p.strip() for p in [title, desc] if p]
        if 'DuckDuckGo' in phrases:
            phrases.remove('DuckDuckGo')
        for model in phrases[:10]:
            words = re.findall(r'\b[A-Za-z]{3,}\b', model)
            if len(words) >= 2:
                return model
    except Exception:
        pass
    return None


def _lookup_device_model(device_raw):
    """Lookup phone model using cache and search for unknown codes."""
    if not device_raw or str(device_raw).strip() in ("K", "Noma'lum", ""):
        return "Android Telefon"
    device_raw = str(device_raw).strip()
    if device_raw.startswith("K •"):
        device_raw = "Android Telefon •" + device_raw[3:]
    elif device_raw.startswith("K "):
        device_raw = "Android Telefon " + device_raw[2:]
    elif device_raw == "K":
        device_raw = "Android Telefon"

    cache = _get_device_models_cache()
    cached_result = cache.get("models", {}).get(device_raw)
    if cached_result:
        cache["last_used"] = int(time.time())
        _save_device_models_cache(cache)

    for code, commercial_name in PHONE_MODELS.items():
        if code in device_raw:
            return commercial_name

    import re
    xiaomi_match = re.search(r"\b(\d{5}[A-Z0-9]{4,5}[A-Z])\b", device_raw)
    if xiaomi_match:
        code = xiaomi_match.group(1)
        if "PC" in code:
            return f"POCO ({code})"
        elif "RN" in code:
            return f"Redmi Note ({code})"
        elif "PN" in code:
            return f"Xiaomi ({code})"

    samsung_s_match = re.search(r"SM-S(9\d{2}|7\d{2})([A-Z]?)", device_raw)
    if samsung_s_match:
        num = samsung_s_match.group(1)
        gen = num[0]
        gen_map = {"1": "S21", "2": "S22", "3": "S23", "4": "S24", "5": "S25"}
        if gen == "7":
            num += "FE"
        return f"Samsung Galaxy {gen_map.get(num[0], f'S{num[0]}')}{num[1:]}"
    return device_raw


def detect_network_provider(ip, client_net=""):
    if client_net in ("Wi-Fi", "Mobil internet"):
        return client_net
    if not ip or ip in ("127.0.0.1", "localhost", "::1"):
        return "📶 Wi-Fi"
    
    # Fast Geo/ISP API lookup with 1.2s timeout
    try:
        url = f"http://ip-api.com/json/{ip}?fields=isp,org,mobile"
        req = urllib.request.Request(url, headers={"User-Agent": "QodirovsNetDetect"})
        with urllib.request.urlopen(req, timeout=1.2) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("mobile") is True:
                return "📱 Mobil internet"
            provider = f"{data.get('isp', '')} {data.get('org', '')}".lower()
            mobile_keywords = ["uzmobile", "ucell", "beeline", "mobiuz", "humans", "perfectum", "coscom", "unitel"]
            if any(kw in provider for kw in mobile_keywords):
                return "📱 Mobil internet"
            return "📶 Wi-Fi"
    except Exception:
        pass
    return "📶 Wi-Fi"
    return {"views": {}, "quiz": [], "visitors_log": []}


def _headers(token=None):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "QodirovsStatsAPI",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def _merge_quiz_list(existing_list, new_items):
    """
    Append-Only Merge for quiz leaderboard.
    Keeps the best score for each player (by id and name), never deletes records.
    """
    merged_map = {}
    for item in existing_list + new_items:
        if not isinstance(item, dict):
            continue
        # Use player id as primary key, or name if id is missing/generic
        qid = str(item.get("id", "")).strip()
        qname = str(item.get("name", "")).strip().lower()
        key = qid if qid and qid != "Mehmon" else (f"name_{qname}" if qname and qname != "mehmon" else f"entry_{len(merged_map)}")
        
        current = merged_map.get(key)
        if not current:
            merged_map[key] = dict(item)
        else:
            try:
                curr_pct = int(current.get("percentage", 0) or 0)
                item_pct = int(item.get("percentage", 0) or 0)
                curr_score = int(current.get("score", 0) or 0)
                item_score = int(item.get("score", 0) or 0)
            except (ValueError, TypeError):
                curr_pct, item_pct, curr_score, item_score = 0, 0, 0, 0

            # If new result is better or equal score, update stats
            if item_pct > curr_pct or (item_pct == curr_pct and item_score >= curr_score):
                updated = dict(item)
                # Keep earlier metadata if missing in new
                for field in ("device", "country", "city", "location", "source"):
                    if not updated.get(field) and current.get(field):
                        updated[field] = current[field]
                merged_map[key] = updated
            else:
                # Keep better score, but update name if new has a real name
                if item.get("name") and item["name"] != "Mehmon" and current.get("name") == "Mehmon":
                    current["name"] = item["name"]
    return list(merged_map.values())


def _extract_quiz_from_logs(visitors_log):
    """Extract any quiz events that were recorded in visitors_log."""
    extracted = []
    for item in visitors_log:
        if not isinstance(item, dict):
            continue
        action = str(item.get("action", ""))
        detail = str(item.get("detail", ""))
        if "viktorina" in action.lower() or "quiz" in action.lower():
            # Try to parse detail: e.g. "IBROXIM: 8/10 (80%)" or "8/10 (80%)"
            import re
            m = re.search(r'(\d+)\s*/\s*(\d+)', detail)
            score = int(m.group(1)) if m else 0
            total = int(m.group(2)) if m else 10
            pct_m = re.search(r'(\d+)%', detail)
            percentage = int(pct_m.group(1)) if pct_m else (round(score / total * 100) if total > 0 else 0)
            # Try to extract name
            name = "Mehmon"
            name_m = re.search(r'^([^:(]+)', detail)
            if name_m:
                cand = name_m.group(1).strip()
                if cand and cand != "Viktorina yakunlandi" and not cand.isdigit():
                    name = cand
            extracted.append({
                "id": str(item.get("id", "Mehmon")),
                "name": name,
                "yonalish": "Umumiy",
                "score": score,
                "total": total,
                "mode": total,
                "percentage": percentage,
                "date": item.get("date", datetime.now(timezone.utc).isoformat()),
                "device": item.get("device", ""),
                "country": item.get("country", "UZ"),
                "region": item.get("region", "TK"),
                "city": item.get("city", "Tashkent"),
                "location": f"{item.get('country', 'UZ')} • {item.get('city', 'Tashkent')}",
                "source": item.get("source", "To'g'ridan-to'g'ri"),
            })
    return extracted


def _decode_stats(data):
    if not isinstance(data, dict):
        raise ValueError("stats.json JSON obyekt bo'lishi kerak.")
    views = data.get("views", {})
    quiz = data.get("quiz", [])
    quiz_lb = data.get("quiz_leaderboard", [])
    visitors_log = data.get("visitors_log", [])
    
    # Filter bots from historical log
    clean_logs = []
    for item in visitors_log:
        if not isinstance(item, dict): continue
        device = str(item.get("device", "")).lower()
        action = str(item.get("action", ""))
        # Filter obvious Linux-only pings or vercel health checks
        if "linux" in device and action == "Saytga kirdi": continue
        clean_logs.append(item)

    # Merge quiz, quiz_leaderboard and any quiz found in visitors_log
    log_quizzes = _extract_quiz_from_logs(clean_logs)
    merged_quiz = _merge_quiz_list(quiz + quiz_lb, log_quizzes)

    return {
        "views": views, 
        "quiz": merged_quiz,
        "quiz_leaderboard": merged_quiz,
        "visitors_log": clean_logs
    }


def _load_public_stats():
    token = (os.environ.get("GITHUB_TOKEN") or "").strip()
    # Always try GitHub API first for fresh data (cache-free)
    try:
        request = urllib.request.Request(f"{CONTENTS_URL}?_={int(time.time())}", headers=_headers(token))
        with urllib.request.urlopen(request, timeout=8) as response:
            content_file = json.loads(response.read().decode("utf-8"))
        content = content_file.get("content", "")
        decoded = base64.b64decode(content).decode("utf-8")
        return _decode_stats(json.loads(decoded))
    except Exception:
        pass

    # Fallback to RAW but it might be cached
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


def _is_bot(ua):
    if not ua: return True
    ua = ua.lower()
    return any(keyword in ua for keyword in BOT_KEYWORDS)


def _format_device(device_raw):
    return _lookup_device_model(device_raw)


def _validated_event(payload, headers=None):
    headers = headers or {}
    ua = headers.get("User-Agent", headers.get("user-agent", ""))
    if _is_bot(ua):
        raise ValueError("Botlar uchun statistika yuritilmaydi.")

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
        player_id = payload.get("id") or f"user_{int(time.time()*1000)}"
        name = str(payload.get("name", "")).strip()[:80] or "Mehmon"
        try:
            score = int(payload.get("score", 0))
            total = int(payload.get("total", 0))
            mode = int(payload.get("mode", total or 10))
        except (TypeError, ValueError) as error:
            raise ValueError("Viktorina natijasi sonli formatda bo'lishi kerak.") from error
        yonalish = str(payload.get("yonalish", payload.get("category", "Umumiy"))).strip()[:80] or "Umumiy"
        if total <= 0:
            total = max(mode, 10)
        if mode <= 0:
            mode = total
        if score < 0:
            score = 0
        if score > total:
            score = total
        percentage = int(payload.get("percentage", round(score / total * 100) if total > 0 else 0))
        date_str = str(payload.get("date") or datetime.now(timezone.utc).isoformat())

        device_raw = str(payload.get("device", "Android Telefon")).strip()[:100]
        device = _format_device(device_raw)
        country = urllib.parse.unquote(headers.get("x-vercel-ip-country", payload.get("country", payload.get("location", "UZ"))))
        region = urllib.parse.unquote(headers.get("x-vercel-ip-country-region", payload.get("region", "TK")))
        city = urllib.parse.unquote(headers.get("x-vercel-ip-city", payload.get("city", "Tashkent")))
        location = str(payload.get("location") or (f"{country} • {city}" if country and city else "UZ"))
        source = str(payload.get("source", "To'g'ridan-to'g'ri")).strip()[:40]

        return {
            "type": "quiz",
            "id": str(player_id),
            "name": name,
            "yonalish": yonalish,
            "score": score,
            "total": total,
            "mode": mode,
            "percentage": percentage,
            "date": date_str,
            "device": device,
            "country": country,
            "region": region,
            "city": city,
            "location": location,
            "source": source,
            "timestamp": int(time.time() * 1000),
        }
    if event_type == "live_log":
        visitor_id = str(payload.get("visitorId", payload.get("id", "Mehmon"))).strip()[:60] or "Mehmon"
        visit_count = str(payload.get("visitCount", "1"))
        screen = str(payload.get("screen", "")).strip()[:20]
        net = str(payload.get("net", "")).strip()[:10]

        device_raw = str(payload.get("device", "Noma'lum")).strip()[:100]
        if screen and screen not in device_raw:
            device_raw += f" • {screen}"

        client_ip = (headers.get("x-forwarded-for") or headers.get("x-real-ip") or "").split(",")[0].strip()
        net_label = detect_network_provider(client_ip, net)
        if net_label and net_label not in device_raw:
            device_raw += f" • {net_label}"

        device = _format_device(device_raw)
        action = str(payload.get("action", "Amal")).strip()[:80]
        detail = str(payload.get("detail", "")).strip()[:150]
        
        # GeoIP from Vercel headers
        country = urllib.parse.unquote(headers.get("x-vercel-ip-country", "UZ"))
        region = urllib.parse.unquote(headers.get("x-vercel-ip-country-region", "TK"))
        city = urllib.parse.unquote(headers.get("x-vercel-ip-city", "Tashkent"))
        
        source = str(payload.get("source", "To'g'ridan-to'g'ri")).strip()[:40]

        return {
            "type": "live_log",
            "id": visitor_id,
            "visitCount": visit_count,
            "device": device,
            "action": action,
            "detail": detail,
            "country": country,
            "region": region,
            "city": city,
            "source": source,
            "date": datetime.now(timezone.utc).isoformat(),
        }
    raise ValueError("Statistika turi 'view', 'quiz' yoki 'live_log' bo'lishi kerak.")


def _apply_event(stats, event):
    if event["type"] == "view":
        product_id = str(event["id"])
        if "views" not in stats or not isinstance(stats["views"], dict):
            stats["views"] = {}
        current = stats["views"].get(product_id, 0)
        try:
            old_val = int(current)
        except (ValueError, TypeError):
            old_val = 0
        stats["views"][product_id] = max(old_val, old_val) + 1
        return

    if event["type"] == "live_log":
        entry = {key: value for key, value in event.items() if key != "type"}
        if "visitors_log" not in stats or not isinstance(stats["visitors_log"], list):
            stats["visitors_log"] = []
        
        # Double check for bot-like behavior in real-time
        if "linux" in str(entry.get("device", "")).lower() and entry.get("action") == "Saytga kirdi":
             return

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

    if event["type"] == "quiz":
        entry = {key: value for key, value in event.items() if key != "type"}
        stats["quiz"] = _merge_quiz_list(stats.get("quiz", []), [entry])
        stats["quiz_leaderboard"] = _merge_quiz_list(stats.get("quiz_leaderboard", []), [entry])
        return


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
            
            # Pass all headers to _validated_event to check for bots and get IP info
            header_dict = {k: v for k, v in self.headers.items()}
            event = _validated_event(payload, header_dict)
            stats = _save_event(event)
            self._send_json(200, {"ok": True, **stats})
        except (UnicodeDecodeError, json.JSONDecodeError, ValueError) as error:
            # Silent skip for bots
            if "Botlar" in str(error):
                self._send_json(200, {"ok": True, "message": "Bot detected"})
            else:
                self._send_json(400, {"error": str(error)})
        except (OSError, RuntimeError) as error:
            self._send_json(502, {"error": str(error)})

    def log_message(self, format_string, *args):
        pass
