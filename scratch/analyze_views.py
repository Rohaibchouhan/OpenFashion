import re

with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Print Tailwind script
m = re.search(r'tailwind\.config\s*=\s*(\{.*?\n\s*\});', html, re.DOTALL)
if m:
    print("=== Tailwind Config ===")
    print(m.group(1))

# Check sidebar HTML
sidebar_match = re.search(r'<aside[^>]*id=[\"\']main-sidebar[\"\'][^>]*>(.*?)</aside>', html, re.DOTALL)
if sidebar_match:
    print("\n=== Sidebar Navigation Items ===")
    nav_links = re.findall(r'<button[^>]*onclick=[\"\']switchTab\([\'\"](.*?)[\'\"]\)[^>]*>(.*?)</button>', sidebar_match.group(1), re.DOTALL)
    for tab, content in nav_links:
        # strip tags
        text = re.sub(r'<[^>]+>', ' ', content).strip()
        text = ' '.join(text.split())
        print(f"Tab: {tab} -> {text}")

# Check views in main
views = re.findall(r'<div[^>]*id=[\"\']view-([^\"\']+)[\"\'][^>]*>', html)
print("\n=== Views Found ===")
print(views)
