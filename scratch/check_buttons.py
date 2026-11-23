import urllib.request, re

req = urllib.request.Request('http://localhost:3000/admin/returns/RET-1092', headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req, timeout=5) as res:
    html = res.read().decode('utf-8')

buttons = re.findall(r'<button[^>]*class=["\']([^"\']*)["\'][^>]*>(.*?)</button>', html, re.DOTALL)
for cls, content in buttons:
    text = re.sub(r'<[^>]+>', ' ', content).strip()
    text = ' '.join(text.split())
    if any(k in text.lower() for k in ['approve', 'reject', 'pass', 'fail', 'refund', 'credit', 'completed']):
        print('Button:', text)
        print('Classes:', cls)
        print('Has inline-flex?', 'inline-flex' in cls)
        print('Has items-center?', 'items-center' in cls)
        print('---')
