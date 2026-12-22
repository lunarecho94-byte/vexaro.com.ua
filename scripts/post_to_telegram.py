import urllib.request
import urllib.parse
import urllib.error
import json
import time
import os
import sys
import re
import io
import tempfile
from datetime import datetime
from PIL import Image, ImageOps

PROJECT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PRODUCTS_FILE = os.path.join(PROJECT_DIR, "src/data/products.json")
# Posted-history lives outside main (sync-state branch worktree in CI) so it never triggers a site rebuild
STATE_DIR = os.environ.get("VEXARO_STATE_DIR", os.path.join(PROJECT_DIR, "state"))
HISTORY_FILE = os.path.join(STATE_DIR, "telegram_posted.json")

# Secrets come only from the environment (GitHub Actions secret), never from code
BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
CHANNEL_ID = os.environ.get("TELEGRAM_CHANNEL_ID", "@vexaro_ua").strip()
SITE_URL = os.environ.get("SITE_URL", "https://vexaro.com.ua").rstrip("/")
MANAGER_LINK = '<a href="https://t.me/+380974524435">@менеджер (+380974524435)</a>'

def log(msg):
    timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    formatted = f"[{timestamp}] [TG-Poster] {msg}"
    print(formatted, flush=True)

def normalize_sku(sku):
    if not sku:
        return ""
    # strip hash, spaces, lowercase
    clean = str(sku).strip().lstrip('#').lower()
    return re.sub(r'[\s\-_\.]+', '', clean)

def normalize_name(name):
    if not name:
        return ""
    clean = str(name).strip().lower()
    # Normalize quotation marks and extra spaces
    clean = re.sub(r'[\'\"«»`\(\)]+', '', clean)
    clean = re.sub(r'\s+', ' ', clean).strip()
    return clean

def get_image_id(img_url):
    if not img_url:
        return ""
    path = img_url.split('?')[0]
    # Locally hosted photos share generic names (img-1.jpg), so their whole path is the id
    if path.startswith('/'):
        return path.lower()
    # Supplier photos have unique names like "9b7c6641-c9fe-4b5d-9558-9ea6ae686b67.jpg"
    return os.path.basename(path).lower()

def load_posted_history():
    history = {'skus': set(), 'images': set(), 'names': set()}
    if os.path.exists(HISTORY_FILE):
        try:
            with open(HISTORY_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                history['skus'] = set(normalize_sku(s) for s in data.get('skus', []))
                history['images'] = set(data.get('images', []))
                history['names'] = set(normalize_name(n) for n in data.get('names', []))
        except Exception as e:
            log(f"Error loading history file: {e}")
            
    return history

def save_posted_history(history):
    data = {
        'skus': sorted(list(history['skus'])),
        'images': sorted(list(history['images'])),
        'names': sorted(list(history['names']))
    }
    # Atomic write to HISTORY_FILE
    try:
        dir_name = os.path.dirname(HISTORY_FILE)
        os.makedirs(dir_name, exist_ok=True)
        with tempfile.NamedTemporaryFile("w", dir=dir_name, delete=False, encoding="utf-8") as tf:
            json.dump(data, tf, ensure_ascii=False, indent=2)
            temp_name = tf.name
        os.replace(temp_name, HISTORY_FILE)
    except Exception as e:
        log(f"Error atomically saving history: {e}")
        

def is_already_posted(prod, history):
    sku = normalize_sku(prod.get('sku'))
    if sku and sku in history['skus']:
        return True, f"SKU '{sku}' already posted"
        
    name = normalize_name(prod.get('name'))
    if name and name in history['names']:
        return True, f"Title '{name}' already posted"
        
    images = prod.get('images', [])
    if images:
        img_id = get_image_id(images[0])
        if img_id and img_id in history['images']:
            return True, f"Image '{img_id}' already posted"
            
    return False, ""

def record_posted(prod, history):
    sku = normalize_sku(prod.get('sku'))
    if sku:
        history['skus'].add(sku)
        
    name = normalize_name(prod.get('name'))
    if name:
        history['names'].add(name)
        
    images = prod.get('images', [])
    if images:
        img_id = get_image_id(images[0])
        if img_id:
            history['images'].add(img_id)
            
    save_posted_history(history)

def format_caption(prod):
    name = prod.get('name', 'Кросівки')
    sku = prod.get('sku', '')
    price = prod.get('price', '')
    old_price = prod.get('oldPrice', '')
    sizes = ", ".join(prod.get('sizes', []))
    material = prod.get('material', 'Текстиль, замша, шкіра')
    season = prod.get('seasonName', 'Демісезон')
    brand = prod.get('brand', 'Бренд')
    
    brand_tag = re.sub(r'[^a-zA-Z0-9а-яА-ЯіїєґІЇЄҐ]', '', brand).lower()
    old_price_str = f"<s>{old_price} ₴</s> " if old_price else ""
    
    caption = (
        f"🔥 <b>НОВИНКА! {name}</b>\n\n"
        f"🔹 <b>Артикул:</b> <code>{sku}</code>\n"
        f"🔹 <b>Сезон:</b> {season}\n"
        f"🔹 <b>Матеріал:</b> {material}\n"
        f"🔹 <b>Розміри в наявності:</b> {sizes}\n\n"
        f"💵 <b>Ціна:</b> {old_price_str}<b>{price} ₴</b>\n\n"
        f"📦 Доставка Новою Поштою 1–2 дні\n"
        f"💳 Оплата після огляду та примірки (накладений платіж)\n\n"
        f"📩 <b>Для замовлення пишіть:</b> {MANAGER_LINK}\n\n"
        f"#{brand_tag} #новинка #кросівки #взуття #наявність"
    )
    return caption

def product_url(prod):
    slug = prod.get('slug', '')
    if not slug:
        return SITE_URL
    q = urllib.parse.urlencode({'utm_source': 'telegram', 'utm_medium': 'channel', 'utm_campaign': 'autopost'})
    return f"{SITE_URL}/product/{urllib.parse.quote(slug)}?{q}"

# A catalog push redeploys the site on Railway, which takes a minute or more.
# Until the new version is live, a new product's page is a 404, so a post made
# right after the push sends buyers to a missing page. Wait until it is live.
LIVE_WAIT_SECONDS = int(os.environ.get("LIVE_WAIT_SECONDS", "600"))
LIVE_POLL_SECONDS = 20

def is_live_on_site(prod):
    """True when the product's own page on the live site opens and shows this product."""
    slug = prod.get('slug', '')
    if not slug:
        return False
    url = f"{SITE_URL}/product/{urllib.parse.quote(slug)}?live_check={int(time.time())}"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (VEXARO autopost check)', 'Cache-Control': 'no-cache'})
        with urllib.request.urlopen(req, timeout=20) as resp:
            if resp.status != 200:
                return False
            html = resp.read().decode('utf-8', errors='ignore')
    except Exception:
        return False
    sku = str(prod.get('sku') or '').strip()
    return (sku and sku in html) or slug in html

def wait_until_live(prod, deadline):
    """Polls the live product page until it opens or the shared deadline passes."""
    while True:
        if is_live_on_site(prod):
            return True
        if time.time() >= deadline:
            return False
        log(f"  … {prod.get('name')} is not on the live site yet (redeploy in progress?), checking again in {LIVE_POLL_SECONDS}s")
        time.sleep(LIVE_POLL_SECONDS)

def check_recent_channel_for_product(prod):
    """Verifies whether product was posted in the latest channel messages."""
    url = f"https://t.me/s/{CHANNEL_ID.lstrip('@')}"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        html = urllib.request.urlopen(req, timeout=10).read().decode('utf-8')
        msgs = re.findall(r'data-post=\"[^\"]+/([0-9]+)\".*?js-message_text\" dir=\"auto\">(.*?)</div>', html, re.S)
        prod_sku = normalize_sku(prod.get('sku'))
        prod_name = normalize_name(prod.get('name'))
        for mid, text in msgs[-15:]:
            m_sku = re.search(r'Артикул:</b>\s*<code>(.*?)</code>', text)
            if m_sku and normalize_sku(m_sku.group(1)) == prod_sku:
                return True
            m_name = re.search(r'НОВИНКА&#33;\s*(.*?)(?:</b>|\n)', text)
            if m_name and normalize_name(m_name.group(1)) == prod_name:
                return True
    except Exception as e:
        log(f"Channel verification notice: {e}")
    return False

def send_product(prod):
    images = prod.get('images', [])
    if not images:
        return False
        
    img_url = images[0]
    if img_url.startswith('/'):
        img_url = f"{SITE_URL}{img_url}"
        
    caption = format_caption(prod)
    
    # Download bytes to ensure 100% deliverability through Cloudflare
    try:
        dl_req = urllib.request.Request(img_url, headers={'User-Agent': 'Mozilla/5.0'})
        img_data = urllib.request.urlopen(dl_req, timeout=15).read()

        # Fix orientation (EXIF transpose) and optimize dimensions for Telegram
        try:
            im = Image.open(io.BytesIO(img_data))
            im = ImageOps.exif_transpose(im)
            if max(im.size) > 1600 or sum(im.size) > 9000:
                resample = getattr(Image, 'Resampling', Image).LANCZOS if hasattr(Image, 'Resampling') else getattr(Image, 'ANTIALIAS', Image.BICUBIC)
                im.thumbnail((1600, 1600), resample)
            out = io.BytesIO()
            im.convert('RGB').save(out, format='JPEG', quality=90)
            img_data = out.getvalue()
        except Exception as img_err:
            log(f"Image processing notice: {img_err}")
    except Exception as e:
        log(f"Failed to fetch image {img_url}: {e}")
        return False

    boundary = '----VexaroStrictBoundary987654321'
    body = []
    body.extend([f'--{boundary}'.encode(), b'Content-Disposition: form-data; name="chat_id"', b'', CHANNEL_ID.encode()])
    body.extend([f'--{boundary}'.encode(), b'Content-Disposition: form-data; name="caption"', b'', caption.encode('utf-8')])
    body.extend([f'--{boundary}'.encode(), b'Content-Disposition: form-data; name="parse_mode"', b'', b'HTML'])
    keyboard = json.dumps({'inline_keyboard': [[{'text': '🛒 Купити на сайті', 'url': product_url(prod)}]]}, ensure_ascii=False)
    body.extend([f'--{boundary}'.encode(), b'Content-Disposition: form-data; name="reply_markup"', b'', keyboard.encode('utf-8')])
    body.extend([f'--{boundary}'.encode(), b'Content-Disposition: form-data; name="photo"; filename="photo.jpg"', b'Content-Type: image/jpeg', b'', img_data])
    body.extend([f'--{boundary}--'.encode(), b''])
    payload = b'\r\n'.join(body)

    api_url = f"https://api.telegram.org/bot{BOT_TOKEN}/sendPhoto"
    
    # SINGLE-SHOT ATTEMPT: Increased timeout to 75s + verification on read timeout
    try:
        req = urllib.request.Request(api_url, data=payload, headers={'Content-Type': f'multipart/form-data; boundary={boundary}'})
        with urllib.request.urlopen(req, timeout=75) as resp:
            res = json.loads(resp.read().decode('utf-8'))
            return res.get('ok', False)
    except urllib.error.HTTPError as e:
        err_body = ""
        try:
            err_body = e.read().decode('utf-8', errors='ignore')
        except Exception:
            pass
        if e.code == 429:
            log("Rate limit (429), pausing 15s...")
            time.sleep(15)
        else:
            log(f"HTTP Error {e.code} for {prod.get('name')}: {err_body}")
        return False
    except Exception as e:
        log(f"Exception posting {prod.get('name')}: {e}")
        # Telegram might have received the message and posted it despite timeout
        time.sleep(3.0)
        if check_recent_channel_for_product(prod):
            log(f"Verified {prod.get('name')} was successfully posted to Telegram despite network exception!")
            return True
        return False

def sync_new_products(limit=3):
    if not os.path.exists(PRODUCTS_FILE):
        log(f"Products file not found: {PRODUCTS_FILE}")
        return 0
        
    history = load_posted_history()
    log(f"Loaded history: {len(history['skus'])} SKUs, {len(history['names'])} titles, {len(history['images'])} images.")
    
    with open(PRODUCTS_FILE, "r", encoding="utf-8") as f:
        products = json.load(f)
        
    # Strictly filter out any item matching by SKU, Name, OR Image
    truly_new = []
    for p in products:
        if not p.get('inStock', True):
            continue
        dup, reason = is_already_posted(p, history)
        if not dup:
            truly_new.append(p)
            
    log(f"Found {len(truly_new)} strictly unique, unposted products.")
    
    if not truly_new:
        log("No new unique products to publish. Channel is perfectly up to date!")
        return 0
        
    to_post = truly_new[:limit]
    log(f"Publishing {len(to_post)} strictly unique products (limit={limit})...")
    
    success = 0
    deadline = time.time() + LIVE_WAIT_SECONDS
    for idx, p in enumerate(to_post, 1):
        sku = p.get('sku')
        name = p.get('name')
        if check_recent_channel_for_product(p):
            log(f"[{idx}/{len(to_post)}] Skipping {name} (art. {sku}): already present in recent channel posts!")
            record_posted(p, history)
            continue
        if not wait_until_live(p, deadline):
            # Not recorded as posted, so the next run tries it again
            log(f"[{idx}/{len(to_post)}] Postponing {name} (art. {sku}): its page is not on the live site yet")
            continue
        log(f"[{idx}/{len(to_post)}] Publishing {name} (art. {sku})...")
        ok = send_product(p)
        if ok:
            success += 1
            record_posted(p, history)
            log(f"  ✓ Successfully published ({success}/{len(to_post)})")
        else:
            log(f"  ✗ Failed to publish")
        time.sleep(3.0)
        
    log(f"Done. Published {success}/{len(to_post)} products.")
    return success

if __name__ == "__main__":
    if not BOT_TOKEN:
        log("TELEGRAM_BOT_TOKEN is not set: autoposting runs only in GitHub Actions. Nothing to do here.")
        sys.exit(0)
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 3
    sync_new_products(limit)
