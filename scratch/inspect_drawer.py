with open('reference_stitch/admin_stitch.html', 'r', encoding='utf-8') as f:
    text = f.read()

idx = text.find('id="order-drawer"')
if idx != -1:
    print(text[idx-50:idx+3500])
