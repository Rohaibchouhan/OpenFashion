with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    lines = f.readlines()

print(f"Total lines: {len(lines)}")
for i, line in enumerate(lines[:120]):
    if 'tailwind' in line or 'colors:' in line or 'fontFamily' in line:
        print(f"L{i}: {line.strip()}")

for i, line in enumerate(lines):
    if 'id="view-' in line or "id='view-" in line:
        print(f"View line {i}: {line.strip()}")
