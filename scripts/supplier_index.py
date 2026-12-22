"""
Which EasyDrop supplier and supplier category each product comes from.

The combined EasyDrop feed does not say which of its suppliers a product belongs to, but the
order notification needs it: an EasyDrop product page lives at
    https://easydrop.one/catalog-view/<supplier id>/<category id>/?search=<product id>
and opens empty when the supplier or category is wrong.

So, next to the combined feed, the sync reads each supplier's own feed (one key each) and records
for every product (EasyDrop group id): the supplier feed key and the product's categoryId.
The result is src/data/supplier-index.json, read by src/app/api/orders/route.ts.
Supplier ids per key are kept by hand in src/data/easydrop-suppliers.json.
"""
import json
import os
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

INDEX_VERSION = 1


def feed_keys(export_url: str) -> list:
    """Supplier keys of a (possibly combined) prom-export URL, in order."""
    qs = urllib.parse.parse_qs(urllib.parse.urlparse(export_url).query)
    keys = []
    for part in qs.get('key', []):
        for k in part.split(','):
            k = k.strip()
            if k and k not in keys:
                keys.append(k)
    return keys


def single_key_url(export_url: str, key: str) -> str:
    """The same export URL, narrowed down to one supplier key."""
    parsed = urllib.parse.urlparse(export_url)
    qs = urllib.parse.parse_qs(parsed.query)
    qs['key'] = [key]
    return urllib.parse.urlunparse(parsed._replace(query=urllib.parse.urlencode(qs, doseq=True)))


def item_group_id(it) -> str:
    """Same grouping rule as sync_catalog.main()."""
    return str(it.attrib.get('group_id') or (it.findtext('barcode') or '').split('-')[0]).strip()


def scan_feed(path: str) -> dict:
    """{group id: category id} for every item of one feed file (streamed, low memory)."""
    out = {}
    for _event, el in ET.iterparse(path, events=('end',)):
        if el.tag == 'item':
            gid = item_group_id(el)
            if gid and gid not in out:
                out[gid] = (el.findtext('categoryId') or '').strip()
            el.clear()
    return out


def feed_header(path: str) -> str:
    """Shop name / company from the start of a feed, for logs (which supplier a key is)."""
    import re
    try:
        with open(path, 'rb') as f:
            head = f.read(8192).decode('utf-8', errors='ignore')
    except Exception:
        return ''
    parts = []
    for tag in ('name', 'company'):
        m = re.search(r'<%s>([^<]{1,120})</%s>' % (tag, tag), head)
        if m:
            parts.append(m.group(1).strip())
    return ' / '.join(parts)


def load_index(path: str) -> dict:
    try:
        with open(path, encoding='utf-8') as f:
            data = json.load(f)
        if isinstance(data, dict) and isinstance(data.get('products'), dict):
            return data
    except Exception:
        pass
    return {'version': INDEX_VERSION, 'products': {}}


def save_index(path: str, index: dict) -> None:
    index['version'] = INDEX_VERSION
    index['products'] = dict(sorted(index['products'].items(), key=lambda kv: kv[0]))
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(index, f, ensure_ascii=False, indent=1, sort_keys=False)
        f.write('\n')
    os.replace(tmp, path)


def download(url: str, dest: str, timeout: int = 300) -> None:
    sep = '&' if '?' in url else '?'
    req = urllib.request.Request(
        f"{url}{sep}_cb={int(time.time())}",
        headers={'User-Agent': 'Mozilla/5.0', 'Cache-Control': 'no-cache'},
    )
    tmp = dest + '.tmp'
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp, open(tmp, 'wb') as out:
            while True:
                chunk = resp.read(1 << 20)
                if not chunk:
                    break
                out.write(chunk)
        os.replace(tmp, dest)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)


def update_index(index: dict, current_gid_cats: dict, key_scans: dict) -> dict:
    """
    Merge one sync run into the index.

    current_gid_cats: {group id: category id} from the combined feed (what is on sale now).
    key_scans: {supplier key: {group id: category id}} from per-supplier feeds read this run
               (may be empty or partial when downloads were skipped or failed).
    Products no longer in the combined feed are dropped; known products keep their supplier
    when this run did not read their supplier's feed.
    """
    old = index.get('products', {})
    owner = {}
    for key, scan in key_scans.items():
        for gid in scan:
            owner.setdefault(gid, key)
    products = {}
    for gid, cat in current_gid_cats.items():
        prev = old.get(gid) or {}
        key = owner.get(gid) or prev.get('k')
        entry = {}
        if key:
            entry['k'] = key
        cat = cat or (key_scans.get(key, {}).get(gid) if key else '') or prev.get('c')
        if cat:
            entry['c'] = str(cat)
        if entry:
            products[gid] = entry
    index['products'] = products
    return index


def missing_gids(index: dict, current_gids) -> list:
    known = index.get('products', {})
    return [g for g in current_gids if not (known.get(g) or {}).get('k')]
