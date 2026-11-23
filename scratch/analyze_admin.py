import re

with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    html = f.read()

print('=== Title & Meta ===')
for m in re.finditer(r'<title>(.*?)</title>', html, re.I):
    print('Title:', m.group(1))

fonts = re.findall(r'fonts\.googleapis\.com[^\"]+', html)
for font in set(fonts):
    print('Font:', font)

print('=== Tailwind Config / Colors / Theme in HTML ===')
tailwind_script = re.findall(r'tailwind\.config\s*=\s*(\{.*?\});', html, re.DOTALL)
if tailwind_script:
    print('Tailwind config:', tailwind_script[0][:800])
else:
    # check script tags
    scripts = re.findall(r'<script[^>]*>(.*?)</script>', html, re.DOTALL)
    for s in scripts:
        if 'tailwind' in s:
            print('Script with tailwind:', s[:600])

print('\n=== Image URLs ===')
imgs = re.findall(r'src=[\"\']([^\"\']+)[\"\']', html)
print(f'Total img src tags: {len(imgs)}')
for img in sorted(set(imgs)):
    print(' -', img)

print('\n=== Top-level structural markup sample ===')
# Let's see the first 3000 chars of body
body_match = re.search(r'<body[^>]*>(.*)', html, re.DOTALL)
if body_match:
    body = body_match.group(1)
    print(body[:2500])
