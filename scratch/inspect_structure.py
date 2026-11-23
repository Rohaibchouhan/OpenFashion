with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    text = f.read()

import re

# Header / topbar inspection
header = re.search(r'<header[^>]*>(.*?)</header>', text, re.DOTALL)
if header:
    print("=== HEADER MARKUP ===")
    print(header.group(0)[:1500])

# Sidebar inspection
sidebar = re.search(r'<aside[^>]*>(.*?)</aside>', text, re.DOTALL)
if sidebar:
    print("\n=== SIDEBAR MARKUP ===")
    print(sidebar.group(0)[:2000])

# Overview inspection sample
overview = re.search(r'<section id="view-overview"[^>]*>(.*?)</section>', text, re.DOTALL)
if overview:
    print("\n=== OVERVIEW MARKUP SAMPLE ===")
    print(overview.group(0)[:2000])
