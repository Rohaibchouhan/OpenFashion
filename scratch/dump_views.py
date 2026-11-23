with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    text = f.read()

import re

def dump_section(title, start_id, end_id=None):
    print(f"\n=================== {title} ===================")
    pattern = rf'(<section id="{start_id}".*?)(?:<section id="{end_id}"|<!-- Order Details Drawer|</body>)' if end_id else rf'(<section id="{start_id}".*?)(?:<!-- Order Details Drawer|</body>)'
    m = re.search(pattern, text, re.DOTALL)
    if m:
        content = m.group(1)
        print(f"Length: {len(content)} characters")
        # print first 1500 and last 500 chars
        print(content[:1500])
        print("...\n" + content[-800:])

dump_section("OVERVIEW", "view-overview", "view-orders")
dump_section("ORDERS", "view-orders", "view-inventory")
dump_section("INVENTORY", "view-inventory", "view-vip")
dump_section("VIP CUSTOMERS", "view-vip", "view-settings")
dump_section("SETTINGS", "view-settings")
