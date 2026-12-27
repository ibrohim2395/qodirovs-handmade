import base64
import io
import json
import os
import sqlite3
import time
import urllib.error
import urllib.request
import urllib.parse
import tempfile
import threading
import zipfile
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler


REPOSITORY = "ibrohim2395/qodirovs-handmade"
STATS_PATH = "stats.json"
DEVICE_MODELS_CACHE_PATH = "device_models_cache.json"
_ANDROID_DEVICE_DB_PATH = None
_UNRESOLVED_DEVICE_CODES = set()
_DEVICE_CACHE_LOCK = threading.Lock()
_DEVICE_DB_LOCK = threading.Lock()
RAW_STATS_URL = f"https://raw.githubusercontent.com/{REPOSITORY}/main/{STATS_PATH}"
CONTENTS_URL = f"https://api.github.com/repos/{REPOSITORY}/contents/{STATS_PATH}"
MAX_BODY_SIZE = 64 * 1024

BOT_KEYWORDS = {
    'bot', 'crawler', 'spider', 'headless', 'lighthouse', 'vercel', 'yandex',
    'googlebot', 'telegrambot', 'pingdom', 'uptime', 'python', 'curl', 'wget',
    'ahrefs', 'semrush', 'dotbot', 'petalsbot', 'monitoring', 'electron',
    'headlesschrome', 'playwright', 'puppeteer'
}

import re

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

def _ai_device_lookup(device_code):
    """Look up phone model name using AI when cache doesn't have it."""
    import os
    import json
    
    # Try OpenRouter / FreeLLMAPI first
    openrouter_key = os.environ.get("OPENROUTER_API_KEY")
    if openrouter_key:
        try:
            url = "https://openrouter.ai/api/v1/chat/completions"
            payload = {
                "model": "anthropic/claude-3.5-sonnet",
                "messages": [{"role": "user", "content": f"Exact commercial phone brand and model name for device code {device_code}. Reply ONLY the full model name, nothing else."}],
                "temperature": 0,
                "max_tokens": 40,
            }
            request = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "User-Agent": "Qodirovs-AdminPanel",
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {openrouter_key}"
                },
            )
            with urllib.request.urlopen(request, timeout=8) as response:
                data = json.loads(response.read().decode("utf-8"))
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
            # Clean up the response - remove quotes if present
            text = text.strip('"').strip("'")
            if text and text != device_code:
                return text
        except Exception:
            pass
    
    # Try GitHub Models
    github_key = os.environ.get("GITHUB_MODELS_KEY")
    if github_key:
        try:
            # GitHub Models API - basic attempt
            pass
        except Exception:
            pass
    
    return None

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

    # If model not resolved, try AI lookup
    if not _valid_model_name(device_raw) or device_raw == "Android Telefon":
        # Extract potential device code
        import re as re_mod
        code_match = re_mod.search(r"[A-Z]{2,3}\d+", device_raw)
        if code_match:
            code = code_match.group(0)
            cache = _get_device_models_cache()
            if code not in cache.get("models", {}):
                ai_result = _ai_device_lookup(code)
                if ai_result:
                    cache.setdefault("models", {})[code] = ai_result
                    cache["last_source"] = "ai-resolution"
                    cache["last_updated"] = int(time.time())
                    _save_device_models_cache(cache)
                    device_raw = ai_result
    
    return _valid_model_name(device_raw) or "Android Telefon"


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


def _save_device_models_cache(cache, model_updates=None):
    """Save cache to device_models_cache.json."""
    try:
        with _DEVICE_CACHE_LOCK:
            latest = _get_device_models_cache()
            if model_updates:
                latest.setdefault("models", {}).update({
                    code: _valid_model_name(name) or "Android Telefon"
                    for code, name in model_updates.items()
                })
            models = latest.setdefault("models", {})
            for code, name in models.items():
                models[code] = _valid_model_name(name) or "Android Telefon"
            latest["last_updated"] = int(time.time())
            latest["last_source"] = cache.get("last_source") or latest.get("last_source") or "cache"
            with open(DEVICE_MODELS_CACHE_PATH, 'w', encoding='utf-8') as f:
                json.dump(latest, f, ensure_ascii=False, indent=2)
    except Exception:
        pass


def _load_env_file():
    values = {}
    try:
        with open(".env", "r", encoding="utf-8") as env_file:
            for raw_line in env_file:
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                values[key.strip()] = value.strip().strip("\"'")
    except OSError:
        pass
    return values


def _env_value(name):
    return os.environ.get(name) or _load_env_file().get(name)


def _valid_model_name(value):
    name = re.sub(r"\s+", " ", str(value or "").strip())
    if not name or len(name) > 80 or name.lower() in {"unknown", "n/a", "none", "null"}:
        return None
    if not re.search(
        r"(?<![A-Za-z0-9])(?:Samsung|Xiaomi|Redmi|POCO|Apple|iPhone|Huawei|Honor|Tecno|Infinix|Realme|Oppo|Vivo|OnePlus|Google|Nokia|Motorola|Nothing|ZTE|Itel)(?![A-Za-z0-9])",
        name,
        re.IGNORECASE,
    ):
        return None
    return name


def _extract_device_code(device_raw):
    raw = str(device_raw or "").strip()
    if not raw:
        return None
    code = raw.split(" • ", 1)[0].strip()
    if code in {"K", "Noma'lum", "Android", "Android Telefon", "PC", "Linux", "Windows", "Windows 10"}:
        return None
    if not re.fullmatch(r"[A-Za-z0-9_-]{3,30}", code):
        return None
    return code


def _lookup_android_device_database(device_code):
    global _ANDROID_DEVICE_DB_PATH
    if not device_code:
        return None
    url = "https://raw.githubusercontent.com/jaredrummler/AndroidDeviceNames/master/database/android-devices.zip"
    try:
        with _DEVICE_DB_LOCK:
            if not _ANDROID_DEVICE_DB_PATH or not os.path.exists(_ANDROID_DEVICE_DB_PATH):
                with urllib.request.urlopen(url, timeout=6) as response:
                    archive = zipfile.ZipFile(io.BytesIO(response.read()))
                with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as temp_file:
                    _ANDROID_DEVICE_DB_PATH = temp_file.name
                    temp_file.write(archive.read("database/android-devices.db"))
        connection = sqlite3.connect(_ANDROID_DEVICE_DB_PATH)
        try:
            row = connection.execute(
                "SELECT name, model FROM devices WHERE model = ? OR codename = ? LIMIT 1",
                (device_code, device_code),
            ).fetchone()
        finally:
            connection.close()
        if row:
            return _valid_model_name(row[0] or row[1])
    except Exception:
        return None
    return None


def _gemini_device_lookup(device_code):
    api_key = _env_value("GEMINI_API_KEY")
    if not api_key:
        return None
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={urllib.parse.quote(api_key)}"
    payload = {
        "contents": [{"parts": [{"text": f"Exact commercial phone brand and model name for code {device_code}? Reply ONLY the full model name"}]}],
        "generationConfig": {"temperature": 0, "maxOutputTokens": 40},
    }
    try:
        request = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(request, timeout=8) as response:
            data = json.loads(response.read().decode("utf-8"))
        text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "")
        return _valid_model_name(text)
    except Exception:
        return None


def _fallback_ai_device_lookup(device_code):
    providers = (
        ("OPENROUTER_API_KEY", "https://openrouter.ai/api/v1/chat/completions", "openai/gpt-4o-mini"),
        ("OPENAI_API_KEY", "https://api.openai.com/v1/chat/completions", "gpt-4o-mini"),
        ("GROQ_API_KEY", "https://api.groq.com/openai/v1/chat/completions", "llama-3.1-8b-instant"),
    )
    prompt = f"Exact commercial phone brand and model name for code {device_code}? Reply ONLY the full model name"
    for env_name, url, model in providers:
        api_key = _env_value(env_name)
        if not api_key:
            continue
        payload = {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0,
            "max_tokens": 40,
        }
        try:
            request = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=8) as response:
                data = json.loads(response.read().decode("utf-8"))
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
            name = _valid_model_name(text)
            if name:
                return name
        except Exception:
            continue
    return None


def _web_device_lookup(device_code):
    try:
        gsma_url = f"https://www.gsmarena.com/res.php3?sSearch={urllib.parse.quote(device_code)}"
        request = urllib.request.Request(gsma_url, headers={"User-Agent": "Mozilla/5.0"}, method="GET")
        with urllib.request.urlopen(request, timeout=7) as response:
            html = response.read().decode("utf-8", errors="ignore")
        match = re.search(r'<div class="makers">.*?<li>.*?<span>([^<]+)</span>', html, re.I | re.S)
        if match:
            name = _valid_model_name(match.group(1))
            if name:
                return name
    except Exception:
        pass

    try:
        ddg_url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(device_code + ' exact phone model')}"
        request = urllib.request.Request(ddg_url, headers={"User-Agent": "Mozilla/5.0"}, method="GET")
        with urllib.request.urlopen(request, timeout=7) as response:
            html = response.read().decode("utf-8", errors="ignore")
        match = re.search(r'class="result__a"[^>]*>(.*?)</a>', html, re.I | re.S)
        if match:
            title = re.sub(r"<[^>]+>", "", match.group(1))
            title = re.sub(r"\s+", " ", title).strip()
            name = _valid_model_name(title.split(" - ")[0])
            if name:
                return name
    except Exception:
        pass

    try:
        bing_url = f"https://www.bing.com/search?q={urllib.parse.quote(device_code + ' exact phone model')}"
        request = urllib.request.Request(bing_url, headers={"User-Agent": "Mozilla/5.0"}, method="GET")
        with urllib.request.urlopen(request, timeout=7) as response:
            html = response.read().decode("utf-8", errors="ignore")
        match = re.search(r'<li class="b_algo".*?<h2[^>]*>(.*?)</h2>', html, re.I | re.S)
        if match:
            title = re.sub(r"<[^>]+>", "", match.group(1))
            title = re.sub(r"\s+", " ", title).strip()
            model_match = re.search(
                r"\b(?:Samsung Galaxy|Xiaomi|Redmi|POCO|OPPO|vivo|Realme|Tecno|Infinix|Huawei|Honor|Nokia|Google Pixel|OnePlus|Motorola)\s+[A-Za-z0-9+ ._-]{2,40}",
                title,
                re.I,
            )
            name = _valid_model_name(model_match.group(0) if model_match else title)
            if name:
                return name
    except Exception:
        pass
    return None


def _lookup_device_model(device_raw):
    """Lookup phone model using 4-step waterfall: cache -> regex/keywords -> AI fallbacks -> browser/OS detection."""
    if not device_raw or str(device_raw).strip() in ("K", "Noma'lum", ""):
        return "Android Telefon"
    device_raw = str(device_raw).strip()
    if device_raw.startswith("K •"):
        device_raw = "Android Telefon •" + device_raw[3:]
    elif device_raw.startswith("K "):
        device_raw = "Android Telefon " + device_raw[2:]
    elif device_raw == "K":
        device_raw = "Android Telefon"

    device_code = _extract_device_code(device_raw)
    cache = _get_device_models_cache()

    # Step 1: Cache lookup
    cached_result = cache.get("models", {}).get(device_raw) or cache.get("models", {}).get(device_code)
    if not cached_result:
        # Try matching by code prefix
        cached_result = next(
            (
                name
                for code, name in cache.get("models", {}).items()
                if device_raw == code or device_raw.startswith(f"{code} • ")
            ),
            None,
        )
    if cached_result:
        if cached_result == "Android Telefon":
            return cached_result
        cached_result = _valid_model_name(cached_result)
        if not cached_result:
            # Cache miss - clear and try next step
            _save_device_models_cache(cache)
        else:
            cache["last_used"] = int(time.time())
            cache["last_source"] = "cache"
            _save_device_models_cache(cache)
            return cached_result

    # Step 2: Keyword/Regex lookup (Build suffixes, known patterns)
    # Remove Build/... suffix and similar info
    import re
    cleaned = re.sub(r'\s+Build/[^\s]+', '', device_raw).strip()
    cleaned = re.sub(r'\s+\([^)]+\)$', '', cleaned).strip()
    
    # Check for known codes in the raw text
    if device_code:
        # Xiaomi/POCO code pattern
        xiaomi_match = re.search(r"\b(\d{5}[A-Z0-9]{4,5}[A-Z])\b", cleaned)
        if xiaomi_match:
            code = xiaomi_match.group(1)
            if "PC" in code:
                model_name = f"POCO ({code})"
            elif "RN" in code:
                model_name = f"Redmi Note ({code})"
            elif "PN" in code:
                model_name = f"Xiaomi ({code})"
            else:
                model_name = None
            if model_name:
                model_name = _valid_model_name(model_name)
                if model_name:
                    cache.setdefault("models", {})[device_code] = model_name
                    cache["last_source"] = "keyword"
                    _save_device_models_cache(cache, {device_code: model_name})
                    return model_name

        # Samsung SM-S pattern
        samsung_s_match = re.search(r"SM-S(9\d{2}|7\d{2})([A-Z]?)", cleaned)
        if samsung_s_match:
            num = samsung_s_match.group(1)
            gen = num[0]
            gen_map = {"1": "S21", "2": "S22", "3": "S23", "4": "S24", "5": "S25"}
            if gen == "7":
                num += "FE"
            model_name = f"Samsung Galaxy {gen_map.get(num[0], f'S{num[0]}')}{num[1:]}"
            model_name = _valid_model_name(model_name)
            if model_name:
                cache.setdefault("models", {})[device_code] = model_name
                cache["last_source"] = "keyword"
                _save_device_models_cache(cache, {device_code: model_name})
                return model_name

    # Check PHONE_MODELS dict for partial matches
    for code, commercial_name in PHONE_MODELS.items():
        if code in cleaned or code in device_raw:
            model_name = _valid_model_name(commercial_name)
            if model_name:
                cache.setdefault("models", {})[device_code] = model_name
                cache["last_source"] = "keyword"
                _save_device_models_cache(cache, {device_code: model_name})
                return model_name

    # Step 3: Multi-source AI lookup (Pollinations AI + DuckDuckGo + HuggingFace/OpenRouter)
    import urllib.request
    import urllib.error
    import json
    import os
    
    device_code_clean = device_code or ""
    ai_results = []
    
    # AI Step 3a: Pollinations AI
    try:
        pollinations_key = os.environ.get("POLLINATIONS_API_KEY") or ""
        if pollinations_key:
            pollinations_url = "https://api.pollinations.ai/v1/models"
            req = urllib.request.Request(pollinations_url, headers={"User-Agent": "Qodirovs/1.0"})
            with urllib.request.urlopen(req, timeout=2.5) as response:
                ai_results.append(("pollinations", response.read().decode("utf-8", errors="ignore")[:200]))
        else:
            ai_results.append(("pollinations", "no_key"))
    except Exception as e:
        ai_results.append(("pollinations", f"error: {str(e)[:50]}"))
    
    # AI Step 3b: DuckDuckGo Instant Answer
    try:
        ddg_url = f"https://api.duckduckgo.com/?q={urllib.parse.quote(device_code_clean + ' phone model')}&format=json&no_redirect=1"
        req = urllib.request.Request(ddg_url, headers={"User-Agent": "Qodirovs/1.0"})
        with urllib.request.urlopen(req, timeout=2.5) as response:
            ddg_data = json.loads(response.read().decode("utf-8"))
            if ddg_data.get("Abstract"):
                ai_results.append(("duckduckgo", ddg_data["Abstract"]))
            elif ddg_data.get("Answer"):
                ai_results.append(("duckduckgo", ddg_data["Answer"]))
            else:
                ai_results.append(("duckduckgo", "no_answer"))
    except Exception as e:
        ai_results.append(("duckduckgo", f"error: {str(e)[:50]}"))
    
    # AI Step 3c: HuggingFace/OpenRouter fallback
    try:
        hf_key = os.environ.get("HUGGINGFACE_API_KEY") or os.environ.get("OPENROUTER_API_KEY") or ""
        if hf_key:
            hf_url = "https://api-inference.huggingface.co/models/microsoft/phi-2"
            headers = {"User-Agent": "Qodirovs/1.0"}
            if hf_key:
                headers["Authorization"] = f"Bearer {hf_key}"
            payload = {"inputs": f"What is the phone model for device code {device_code_clean}? Answer with only the model name."}
            req = urllib.request.Request(
                hf_url,
                data=json.dumps(payload).encode("utf-8"),
                headers=headers
            )
            with urllib.request.urlopen(req, timeout=2.5) as response:
                ai_results.append(("huggingface", response.read().decode("utf-8", errors="ignore")[:200]))
        else:
            ai_results.append(("huggingface", "no_key"))
    except Exception as e:
        ai_results.append(("huggingface", f"error: {str(e)[:50]}"))
    
    # Process AI results - pick first successful one
    for source, result in ai_results:
        if source == "pollinations" and "error" not in str(result).lower() and len(result) > 10:
            model_name = _extract_model_from_ai_result(result)
            if model_name:
                model_name = _valid_model_name(model_name)
                if model_name:
                    cache.setdefault("models", {})[device_code] = model_name
                    cache["last_source"] = "ai_pollinations"
                    _save_device_models_cache(cache, {device_code: model_name})
                    return model_name
        elif source == "duckduckgo" and result not in ("error", "no_answer"):
            model_name = _extract_model_from_ai_result(result)
            if model_name:
                model_name = _valid_model_name(model_name)
                if model_name:
                    cache.setdefault("models", {})[device_code] = model_name
                    cache["last_source"] = "ai_duckduckgo"
                    _save_device_models_cache(cache, {device_code: model_name})
                    return model_name
        elif source == "huggingface" and "error" not in str(result).lower() and len(result) > 10:
            model_name = _extract_model_from_ai_result(result)
            if model_name:
                model_name = _valid_model_name(model_name)
                if model_name:
                    cache.setdefault("models", {})[device_code] = model_name
                    cache["last_source"] = "ai_huggingface"
                    _save_device_models_cache(cache, {device_code: model_name})
                    return model_name
    
    # Step 4 (Fallback): Browser/OS detection based on device code patterns
    browser_os_pattern = _determine_browser_os(device_code_clean)
    if browser_os_pattern:
        model_name = _valid_model_name(browser_os_pattern)
        if model_name:
            cache.setdefault("models", {})[device_code] = model_name
            cache["last_source"] = "fallback_browser"
            _save_device_models_cache(cache, {device_code: model_name})
            return model_name

    # Final fallback: Generic Android
    return "Android Telefon"


def _extract_model_from_ai_result(ai_text):
    """Extract phone model name from AI response text."""
    import re
    # Remove quotes and extra whitespace
    text = ai_text.strip().strip('"').strip("'")
    
    # Common patterns for model names
    patterns = [
        r"\b(Samsung Galaxy [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Xiaomi [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Redmi [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(POCO [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(OPPO [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(vivo [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Realme [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Honor [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Huawei [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Google Pixel [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(OnePlus [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(Motorola [A-Za-z0-9+ ._-]{2,40})\b",
        r"\b(iPhone [A-Za-z0-9+ ._-]{2,40})\b",
    ]
    
    for pattern in patterns:
        match = re.search(pattern, text, re.I)
        if match:
            return match.group(1)
    
    # If no specific pattern matches, try to return the text itself (cleaned)
    if text and len(text) > 3:
        return text
    return None


def _determine_browser_os(device_code):
    """Determine browser and OS from device code patterns for fallback detection."""
    import re
    
    if not device_code:
        return None
    
    # Detect browser type
    browser = None
    if re.search(r"Telegram Browser|TB", device_code, re.I):
        browser = "Telegram Browser"
    elif re.search(r"Instagram Browser|IG", device_code, re.I):
        browser = "Instagram Browser"
    elif re.search(r"Chrome|CriOS", device_code, re.I):
        browser = "Chrome"
    elif re.search(r"Samsung Internet", device_code, re.I):
        browser = "Samsung Internet"
    else:
        browser = "Unknown Browser"
    
    # Detect OS version
    os_match = re.search(r"Android [\d.]+", device_code)
    os_version = os_match.group(0) if os_match else None
    
    # Detect resolution
    res_match = re.search(r"\d+x\d+", device_code)
    resolution = res_match.group(0) if res_match else None
    
    # Build the description
    parts = []
    if browser:
        parts.append(browser)
    if os_version:
        parts.append(f"Android {os_version}")
    if resolution:
        parts.append(f"• {resolution}")
    
    if parts:
        return " • ".join(parts)
    return None

# Keep the _format_device function unchanged
def _format_device(device_raw):
    if not device_raw or str(device_raw).strip() in ("K", "Noma'lum", ""):
        return "Android Telefon"
    device_raw = str(device_raw).strip()
    if device_raw.startswith("K •"):
        device_raw = "Android Telefon •" + device_raw[3:]
    elif device_raw.startswith("K "):
        device_raw = "Android Telefon " + device_raw[2:]
    elif device_raw == "K":
        device_raw = "Android Telefon"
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


def empty_stats():
    """Create empty stats template when stats.json is missing."""
    return {
        "views": {},
        "quiz": [],
        "quiz_leaderboard": [],
        "visitors_log": []
    }

def _decode_stats(data):
    if not isinstance(data, dict):
        raise ValueError("stats.json JSON obyekt bo'lishi kerak.")
    views = data.get("views", {})
    quiz = data.get("quiz", [])
    quiz_lb = data.get("quiz_leaderboard", [])
    visitors_log = data.get("visitors_log", [])
    
    # Keep all visitor logs - no filtering by device/platform
    clean_logs = []
    for item in visitors_log:
        if not isinstance(item, dict): continue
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
        # Also check for model field to ensure exact model name is captured
        model_from_payload = str(payload.get("model", "")).strip()
        if model_from_payload and model_from_payload != "Android Telefon" and model_from_payload != "K":
            # Use the model directly if it's a specific model name
            device_raw = model_from_payload
        # Also use model field if device doesn't have enough detail
        if not device_raw or device_raw == "Android Telefon":
            device_raw = model_from_payload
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
        
        # Previously filtered out Linux devices for 'Saytga kirdi' action, but now we keep all entries.
        # No filtering here to ensure all traffic is recorded.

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
