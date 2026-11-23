import urllib.request

routes = [
    '/admin',
    '/admin/orders',
    '/admin/products',
    '/admin/categories',
    '/admin/inventory',
    '/admin/transfers',
    '/admin/suppliers',
    '/admin/customers',
    '/admin/vip',
    '/admin/sales',
    '/admin/analytics',
    '/admin/discounts',
    '/admin/returns',
    '/admin/shipping',
    '/admin/staff',
    '/admin/stores',
    '/admin/notifications',
    '/admin/reviews',
    '/admin/marketing',
    '/admin/settings'
]

print("Testing all 20 Admin routes on http://localhost:3000...")
all_pass = True
for r in routes:
    url = f"http://localhost:3000{r}"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=10) as resp:
            print(f"{r:<24} -> HTTP {resp.status} (OK)")
    except Exception as e:
        print(f"{r:<24} -> FAILED ({e})")
        all_pass = False

if all_pass:
    print("\nSUCCESS: All 20 Admin routes returned HTTP 200 OK!")
else:
    print("\nFAILURE: Some routes failed.")
