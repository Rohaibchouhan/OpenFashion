import re

with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    html = f.read()

# 1. Print full tailwind config
tw = re.search(r'tailwind\.config\s*=\s*(\{.*?\});', html, re.DOTALL)
if tw:
    print('=== Tailwind Config ===')
    print(tw.group(1))

# 2. Find all id tags and sections/tabs
ids = re.findall(r'id=[\"\']([^\"\']+)[\"\']', html)
print('\n=== IDs in HTML ===')
print(ids)

# 3. Find switchTab calls or navigation buttons
tab_switches = re.findall(r'switchTab\([\'\"](.*?)[\'\"]\)', html)
print('\n=== Tabs switched in HTML ===')
print(set(tab_switches))

# 4. Check for modals or drawers
drawers = re.findall(r'id=[\"\'](.*?(?:drawer|modal|palette|popup|card|tab).*?)[\"\']', html, re.I)
print('\n=== Modal/Drawer IDs ===')
print(drawers)

# 5. Let's see the main content sections
sections = re.findall(r'<div[^>]*id=[\"\']tab-(.*?)[\"\'][^>]*>', html)
print('\n=== Tab Containers (id="tab-...") ===')
print(sections)
